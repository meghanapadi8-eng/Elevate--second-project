from __future__ import annotations

import hashlib
import html
import logging
import os
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from typing import Any, Callable
from urllib.parse import urlparse

from fastapi import HTTPException


FetchJson = Callable[[str, dict[str, Any] | None], tuple[dict[str, Any], int]]


def _himalayas(fetch_json: FetchJson, what: str, where: str, job_type: str, page: int, limit: int) -> dict[str, Any]:
    params: dict[str, Any] = {"sort": "recent", "page": max(1, min(50, page)), "limit": max(1, min(20, limit))}
    if where.lower() == "remote":
        params["worldwide"] = "true"
    elif where:
        params["country"] = "IN"
    employment = {"full-time": "Full Time", "part-time": "Part Time", "internship": "Intern"}
    if job_type.lower() in employment:
        params["employment_type"] = employment[job_type.lower()]
    if what.strip():
        params["q"] = what.strip()
    result, status = fetch_json("https://himalayas.app/jobs/api/search", params)
    if not 200 <= status < 300 or not isinstance(result.get("jobs"), list):
        raise HTTPException(502, "Himalayas is temporarily unavailable.")
    jobs = []
    for job in result["jobs"]:
        title = str(job.get("title") or "").strip()
        if not title:
            continue
        url = str(job.get("applicationLink") or job.get("guid") or "")
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or (parsed.hostname or "").lower() not in ("himalayas.app", "www.himalayas.app"):
            url = "https://himalayas.app/jobs"
        employment_type = str(job.get("employmentType") or "").lower().strip()
        normalized_type = {"full time": "full-time", "part time": "part-time", "intern": "internship"}.get(employment_type, "other")
        locations = [str(item).strip() for item in job.get("locationRestrictions", []) if str(item).strip()]
        amounts = [job.get(key) for key in ("minSalary", "maxSalary") if isinstance(job.get(key), (int, float))]
        salary = "–".join((str(job.get("currency", "")).upper() + " " if job.get("currency") else "") + f"{value:,.0f}" for value in amounts)
        if salary:
            salary += " / " + str(job.get("salaryPeriod") or "annual").lower()
        timestamp = job.get("pubDate")
        posted = datetime.fromtimestamp(int(timestamp), timezone.utc).isoformat() if isinstance(timestamp, (int, float)) else ""
        description = re.sub(r"<[^>]*>", "", str(job.get("description") or job.get("excerpt") or ""))
        fallback_id = hashlib.sha1(f"{title}|{job.get('companyName', '')}".encode()).hexdigest()
        jobs.append({"id": "himalayas:" + str(job.get("guid") or fallback_id), "title": title, "company": str(job.get("companyName") or "Company not listed").strip(), "location": ", ".join(locations) if locations else "Remote — Worldwide", "type": normalized_type, "salary": salary or "Not listed", "posted": posted, "description": html.unescape(description).strip(), "url": url, "source": "Himalayas", "sourceUrl": "https://himalayas.app"})
    return {"name": "Himalayas", "url": "https://himalayas.app", "jobs": jobs, "total": int(result.get("totalCount") or len(jobs))}


def _adzuna_india(fetch_json: FetchJson, what: str, where: str, job_type: str, page: int, limit: int) -> dict[str, Any]:
    app_id, app_key = os.getenv("ADZUNA_APP_ID", "").strip(), os.getenv("ADZUNA_APP_KEY", "").strip()
    query = what.strip()
    if job_type == "internship" and "internship" not in query.lower():
        query = (query + " internship").strip()
    params: dict[str, Any] = {"app_id": app_id, "app_key": app_key, "results_per_page": max(5, min(50, limit)), "content-type": "application/json", "sort_by": "date"}
    if where.lower() == "remote":
        query = (query + " remote").strip()
    elif where:
        params["where"] = where
    if query:
        params["what"] = query
    if job_type == "full-time":
        params["full_time"] = 1
    elif job_type == "part-time":
        params["part_time"] = 1
    result, status = fetch_json(f"https://api.adzuna.com/v1/api/jobs/in/search/{max(1, min(10, page))}", params)
    if status == 429:
        raise HTTPException(429, "Adzuna India rate limit reached.")
    if not 200 <= status < 300 or not isinstance(result.get("results"), list):
        raise HTTPException(502, str(result.get("display_name") or result.get("error") or "Adzuna India is temporarily unavailable."))
    jobs = []
    for job in result["results"]:
        title = str(job.get("title") or "").strip()
        if not title:
            continue
        description = str(job.get("description") or "")
        contract_time = str(job.get("contract_time") or "")
        normalized_type = "part-time" if contract_time == "part_time" else "full-time" if contract_time == "full_time" else "internship" if "intern" in (title + description).lower() else "other"
        company = str(job.get("company", {}).get("display_name") or "Company not listed").strip()
        values = (job.get("salary_min"), job.get("salary_max"))
        salary = "–".join(f"₹{float(value):,.0f}" for value in values if value is not None)
        if salary and job.get("salary_is_predicted"):
            salary += " (estimated)"
        url = str(job.get("redirect_url") or "")
        if urlparse(url).scheme not in ("http", "https"):
            url = ""
        fallback_id = hashlib.sha1(f"{title}|{company}".encode()).hexdigest()
        jobs.append({"id": "adzuna-in:" + str(job.get("id") or fallback_id), "title": title, "company": company, "location": job.get("location", {}).get("display_name") or "Location not listed", "type": normalized_type, "contractType": str(job.get("contract_type") or ""), "salary": salary or "Salary not listed", "posted": str(job.get("created") or ""), "description": re.sub(r"<[^>]*>", "", description).strip(), "url": url, "source": "Adzuna India", "sourceUrl": "https://www.adzuna.co.in/"})
    return {"name": "Adzuna India", "url": "https://www.adzuna.co.in/", "jobs": jobs, "total": int(result.get("count") or len(jobs))}


def _dedupe_key(job: dict[str, Any]) -> tuple[str, str, str]:
    def clean(value: Any) -> str:
        return re.sub(r"[^a-z0-9]+", " ", str(value or "").lower()).strip()
    return clean(job.get("title")), clean(job.get("company")), clean(job.get("location"))


def search_jobs(fetch_json: FetchJson, what: str, where: str, job_type: str, page: int, limit: int) -> dict[str, Any]:
    providers = [("Himalayas", _himalayas)]
    if os.getenv("ADZUNA_APP_ID", "").strip() and os.getenv("ADZUNA_APP_KEY", "").strip():
        providers.append(("Adzuna India", _adzuna_india))
    successes, failures = [], []
    with ThreadPoolExecutor(max_workers=len(providers), thread_name_prefix="job-provider") as executor:
        pending = {executor.submit(provider, fetch_json, what, where, job_type, page, limit): name for name, provider in providers}
        for future in as_completed(pending):
            name = pending[future]
            try:
                successes.append(future.result())
            except HTTPException as exc:
                failures.append({"provider": name, "status": exc.status_code, "message": str(exc.detail)})
            except Exception:
                logging.exception("Unexpected %s job provider failure", name)
                failures.append({"provider": name, "status": 502, "message": f"{name} is temporarily unavailable."})
    if not successes:
        status = 429 if failures and all(item["status"] == 429 for item in failures) else 502
        raise HTTPException(status, "All live job sources are temporarily unavailable. Please try again shortly.")
    deduped: dict[tuple[str, str, str], dict[str, Any]] = {}
    for provider in successes:
        for job in provider["jobs"]:
            deduped.setdefault(_dedupe_key(job), job)
    jobs = list(deduped.values())
    names = [provider["name"] for provider in successes]
    return {"configured": True, "provider": " + ".join(names), "providers": [{"name": provider["name"], "sourceUrl": provider["url"], "count": len(provider["jobs"])} for provider in successes], "providerErrors": failures, "partial": bool(failures), "jobs": jobs, "count": len(jobs), "total": sum(provider["total"] for provider in successes)}
