import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException
from fastapi.testclient import TestClient

from backend import main


ROOT = Path(__file__).resolve().parents[1]


class BackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Keep the test database under the project directory. Some restricted
        # environments cannot create or write SQLite databases in the OS temp
        # directory, which prevents the app lifespan from starting.
        cls.temp_dir = ROOT / ".test-data"
        cls.temp_dir.mkdir(exist_ok=True)
        main.DB_PATH = cls.temp_dir / "test.sqlite3"
        cls.client_context = TestClient(main.app)
        cls.client = cls.client_context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.client_context.__exit__(None, None, None)
        for suffix in ("", "-shm", "-wal"):
            database_file = Path(f"{main.DB_PATH}{suffix}")
            if database_file.exists():
                database_file.unlink()
        cls.temp_dir.rmdir()

    def register(self, email):
        response = self.client.post(
            "/auth/register",
            json={"name": "Test User", "email": email, "password": "valid-password-123"},
        )
        self.assertEqual(response.status_code, 201)
        return response.json()["token"]

    def test_registration_login_and_logout(self):
        token = self.register("first@example.com")
        headers = {"Authorization": f"Bearer {token}"}
        self.assertEqual(self.client.get("/auth/me", headers=headers).json()["user"]["email"], "first@example.com")
        login = self.client.post("/auth/login", json={"email": "first@example.com", "password": "valid-password-123"})
        self.assertEqual(login.status_code, 200)
        self.assertEqual(self.client.post("/auth/logout", headers=headers).status_code, 200)
        self.assertEqual(self.client.get("/auth/me", headers=headers).status_code, 401)

    def test_user_records_are_private(self):
        first = self.register("owner@example.com")
        second = self.register("other@example.com")
        first_headers = {"Authorization": f"Bearer {first}"}
        second_headers = {"Authorization": f"Bearer {second}"}
        saved = self.client.post(
            "/applications",
            headers=first_headers,
            json={"jobKey": "Engineer|Example", "data": {"title": "Engineer", "status": "Applied"}},
        )
        self.assertEqual(saved.status_code, 201)
        self.assertEqual(len(self.client.get("/applications", headers=first_headers).json()["applications"]), 1)
        self.assertEqual(self.client.get("/applications", headers=second_headers).json()["applications"], [])

    def test_workspace_data_appears_in_dashboard_and_analytics(self):
        headers = {"Authorization": f"Bearer {self.register('workspace@example.com')}"}
        profile = self.client.put(
            "/profile",
            headers=headers,
            json={"headline": "QA Engineer", "skills": ["Testing"], "preferences": {"role": "QA Engineer"}},
        )
        self.assertEqual(profile.status_code, 200)
        resume = self.client.post(
            "/resumes",
            headers=headers,
            json={"name": "QA resume", "data": {"jobTitle": "QA Engineer", "summary": "Test systems."}},
        )
        self.assertEqual(resume.status_code, 201)
        self.client.post(
            "/applications",
            headers=headers,
            json={"jobKey": "QA Engineer|Elevate", "data": {"status": "Interview", "appliedAt": 1794820000000}},
        )
        dashboard = self.client.get("/dashboard", headers=headers).json()["stats"]
        self.assertEqual(dashboard["savedResumes"], 1)
        self.assertEqual(dashboard["applications"]["interview"], 1)
        analytics = self.client.get("/analytics", headers=headers).json()["analytics"]
        self.assertEqual(analytics["counts"]["Interview"], 1)

    def test_protected_route_rejects_missing_token(self):
        self.assertEqual(self.client.get("/resumes").status_code, 401)

    def test_account_deletion_removes_account_and_cloud_data(self):
        token = self.register("delete-me@example.com")
        headers = {"Authorization": f"Bearer {token}"}
        saved = self.client.post(
            "/resumes",
            headers=headers,
            json={"name": "Private resume", "data": {"fullName": "Delete Me"}},
        )
        self.assertEqual(saved.status_code, 201)
        self.assertEqual(self.client.delete("/auth/account", headers=headers).json(), {"ok": True})
        self.assertEqual(self.client.get("/resumes", headers=headers).status_code, 401)
        login = self.client.post(
            "/auth/login",
            json={"email": "delete-me@example.com", "password": "valid-password-123"},
        )
        self.assertEqual(login.status_code, 401)

    def test_health_reports_sqlite(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["database"], "ok")

    def test_guided_copilot_explains_when_ai_is_not_configured_or_unavailable(self):
        no_key = main.guided_copilot("How do I improve my resume?", {}, ai_unavailable=False)
        failed_provider = main.guided_copilot("How do I improve my resume?", {}, ai_unavailable=True)
        self.assertIn("AI not configured", no_key)
        self.assertIn("AI service unavailable", failed_provider)
        self.assertNotIn("AI provider not configured", failed_provider)

    def test_copilot_reports_provider_failure_as_guided_fallback(self):
        headers = {"Authorization": f"Bearer {self.register('copilot-fallback@example.com')}"}
        with patch.object(main, "GEMINI_KEY", "test-key"), patch.object(
            main, "ai_text", side_effect=HTTPException(502, "provider unavailable")
        ):
            response = self.client.post("/copilot", headers=headers, json={"message": "How can I improve my resume?"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["mode"], "guided")
        self.assertIn("AI service unavailable", response.json()["reply"])
        self.assertNotIn("AI provider not configured", response.json()["reply"])

    def test_ai_provider_errors_are_actionable(self):
        self.assertEqual(
            main.provider_error_message(429),
            (429, "AI usage limit reached. Please wait a minute and try again."),
        )
        self.assertEqual(main.provider_error_message(400)[0], 422)
        self.assertEqual(main.provider_error_message(503)[0], 503)

    def test_ai_task_limits_resume_data_sent_to_provider(self):
        headers = {"Authorization": f"Bearer {self.register('ai-size@example.com')}"}
        oversized = "x" * 50000
        with patch.object(main, "ai_text", return_value="Generated summary") as mocked_ai:
            response = self.client.post(
                "/ai",
                headers=headers,
                json={"task": "summary", "payload": {"resume": {"summary": oversized}}},
            )
        self.assertEqual(response.status_code, 200)
        prompt = mocked_ai.call_args.args[0]
        self.assertLess(len(prompt), 25000)
        self.assertEqual(response.json()["text"], "Generated summary")

    def test_copilot_conversations_can_be_saved_and_reopened(self):
        headers = {"Authorization": f"Bearer {self.register('copilot-history@example.com')}"}
        messages = [
            {"role": "user", "text": "How should I improve my resume?"},
            {"role": "ai", "text": "Start with measurable experience bullets."},
        ]
        created = self.client.post(
            "/copilot/conversations",
            headers=headers,
            json={"title": "Resume improvements", "messages": messages},
        )
        self.assertEqual(created.status_code, 201)
        conversation_id = created.json()["conversation"]["id"]
        listing = self.client.get("/copilot/conversations", headers=headers).json()["conversations"]
        self.assertEqual(listing[0]["title"], "Resume improvements")
        reopened = self.client.get(f"/copilot/conversations/{conversation_id}", headers=headers)
        self.assertEqual(reopened.json()["conversation"]["messages"], messages)
        updated = self.client.put(
            f"/copilot/conversations/{conversation_id}",
            headers=headers,
            json={"title": "Resume improvements", "messages": messages + [{"role": "user", "text": "Give me an example."}]},
        )
        self.assertEqual(updated.status_code, 200)

    def test_interview_coach_generates_round_specific_question(self):
        headers = {"Authorization": f"Bearer {self.register('interview-question@example.com')}"}
        generated = {
            "question": "Tell me about a time you resolved a disagreement with a colleague.",
            "focus": "Communication and conflict resolution",
            "answerGuide": "Use a real situation and explain your actions and result.",
        }
        with patch.object(main, "ai_json", return_value=generated) as mocked_ai:
            response = self.client.post(
                "/interview-coach/question",
                headers=headers,
                json={
                    "role": "Salesforce Administrator",
                    "round": "personal",
                    "previousQuestions": ["Why do you want this role?"],
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["question"], generated["question"])
        prompt = mocked_ai.call_args.args[0]
        self.assertIn("ROUND: personal", prompt)
        self.assertIn("Salesforce Administrator", prompt)
        self.assertIn("do not repeat", prompt)

    def test_interview_coach_scores_answer_and_validates_input(self):
        headers = {"Authorization": f"Bearer {self.register('interview-feedback@example.com')}"}
        too_short = self.client.post(
            "/interview-coach/feedback",
            headers=headers,
            json={"role": "Developer", "round": "technical", "question": "How do you debug an API?", "answer": "I inspect logs."},
        )
        self.assertEqual(too_short.status_code, 400)
        generated = {
            "score": 84,
            "dimensions": {"relevance": 90, "clarity": 82, "evidence": 76, "depth": 88},
            "readiness": {"score": 80, "label": "Nearly ready"},
            "communication": {"structure": 85, "concision": 78, "pace": 75, "fillerControl": 90},
            "strengths": ["Clear debugging sequence", "Good validation step"],
            "improvements": ["Explain how you prioritize hypotheses"],
            "suggestions": ["Practice a two-minute version with one concrete incident."],
            "improvedAnswerGuide": "State the symptom, evidence, tests, fix, and validation.",
            "nextStep": "Practice with one concrete incident.",
        }
        with patch.object(main, "ai_json", return_value=generated):
            response = self.client.post(
                "/interview-coach/feedback",
                headers=headers,
                json={
                    "role": "Developer",
                    "round": "technical",
                    "question": "How do you debug an API?",
                    "answer": "I reproduce the issue, inspect logs, isolate the failing layer, test a fix, and verify the response.",
                    "deliveryMetrics": {"source": "voice", "durationSeconds": 45, "wordCount": 90, "wordsPerMinute": 120, "fillerCount": 2},
                },
            )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["feedback"]["score"], 84)
        self.assertEqual(response.json()["feedback"]["dimensions"]["depth"], 88)
        self.assertEqual(response.json()["feedback"]["readiness"]["score"], 80)
        self.assertEqual(response.json()["feedback"]["communication"]["fillerControl"], 90)
        self.assertIn("Practice a two-minute version", response.json()["feedback"]["suggestions"][0])


if __name__ == "__main__":
    unittest.main()
