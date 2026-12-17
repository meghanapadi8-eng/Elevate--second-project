import os
import unittest
from unittest.mock import patch

from fastapi import HTTPException

from backend.job_providers import search_jobs


HIMALAYAS_JOB = {"guid": "https://himalayas.app/jobs/1", "title": "Software Engineer", "companyName": "Acme", "locationRestrictions": ["Bengaluru"], "employmentType": "Full Time"}
ADZUNA_JOB = {"id": "2", "title": "Software Engineer", "company": {"display_name": "Acme"}, "location": {"display_name": "Bengaluru"}, "redirect_url": "https://www.adzuna.co.in/jobs/details/2", "contract_time": "full_time"}


class JobProviderTests(unittest.TestCase):
    def test_himalayas_remains_available_without_credentials(self):
        def fetch(url, params):
            self.assertIn("himalayas.app", url)
            return {"jobs": [HIMALAYAS_JOB], "totalCount": 1}, 200
        with patch.dict(os.environ, {}, clear=True):
            result = search_jobs(fetch, "engineer", "Bengaluru", "full-time", 1, 20)
        self.assertEqual(result["provider"], "Himalayas")
        self.assertEqual(result["jobs"][0]["source"], "Himalayas")

    def test_configured_adzuna_india_is_merged_and_duplicates_removed(self):
        def fetch(url, params):
            if "adzuna" in url:
                self.assertIn("/jobs/in/search/", url)
                self.assertEqual(params["where"], "Bengaluru")
                return {"results": [ADZUNA_JOB], "count": 1}, 200
            return {"jobs": [HIMALAYAS_JOB], "totalCount": 1}, 200
        with patch.dict(os.environ, {"ADZUNA_APP_ID": "id", "ADZUNA_APP_KEY": "secret"}, clear=True):
            result = search_jobs(fetch, "engineer", "Bengaluru", "full-time", 1, 20)
        self.assertEqual(len(result["providers"]), 2)
        self.assertEqual(len(result["jobs"]), 1)
        self.assertFalse(result["partial"])

    def test_partial_provider_failure_returns_healthy_results(self):
        def fetch(url, params):
            if "adzuna" in url:
                return {"error": "rate limited"}, 429
            return {"jobs": [HIMALAYAS_JOB], "totalCount": 1}, 200
        with patch.dict(os.environ, {"ADZUNA_APP_ID": "id", "ADZUNA_APP_KEY": "secret"}, clear=True):
            result = search_jobs(fetch, "engineer", "", "", 1, 20)
        self.assertTrue(result["partial"])
        self.assertEqual(result["providerErrors"][0]["status"], 429)
        self.assertEqual(len(result["jobs"]), 1)

    def test_total_failure_is_distinct_from_empty_results(self):
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(HTTPException) as caught:
                search_jobs(lambda url, params: ({}, 503), "engineer", "", "", 1, 20)
        self.assertEqual(caught.exception.status_code, 502)


if __name__ == "__main__":
    unittest.main()
