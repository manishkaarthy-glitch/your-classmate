import os
import re
import uuid
import httpx
import pytest

BASE_URL = os.getenv("EVAL_BASE_URL", "http://localhost:3000")


@pytest.fixture(scope="module")
def client():
    with httpx.Client(base_url=BASE_URL, timeout=75.0) as c:
        c.get("/api/health")
        yield c


def ask_chat(client: httpx.Client, question: str, student_id: str, conv_id: str, chapter_id=None):
    payload = {
        "question": question,
        "clientKey": student_id,
        "conversationId": conv_id,
    }
    if chapter_id:
        payload["chapterId"] = chapter_id
    resp = client.post("/api/chat", json=payload)
    assert resp.status_code == 200, f"Unexpected HTTP {resp.status_code}: {resp.text}"
    return resp.json()


def test_greetings_do_not_abstain_or_burn_quota(client):
    sid = f"reg_greet_{uuid.uuid4().hex[:8]}"
    d1 = ask_chat(client, "hi", sid, "conv_greet")
    assert d1["abstained"] is False
    assert d1["modelUsed"] == "agent-smalltalk"
    assert d1["agentsInvoked"] == ["orchestrator", "query_understanding"]
    assert d1["remainingToday"] == 8
    assert d1.get("escalation") is None

    d2 = ask_chat(client, "hello sir", sid, "conv_greet")
    assert d2["abstained"] is False
    assert d2["modelUsed"] == "agent-smalltalk"
    assert d2["remainingToday"] == 8


def test_single_word_concept_and_contextual_reexplain_and_topic_switch(client):
    sid = f"reg_multi_{uuid.uuid4().hex[:8]}"
    conv = "conv_multi"

    # 1. Single-concept query ("what is inertia") must NOT hit abstention gate
    t1 = ask_chat(client, "what is inertia", sid, conv)
    assert t1["abstained"] is False, f"Falsely abstained on 'what is inertia': {t1}"
    assert t1["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]
    assert any("Unit 3" in ref for ref in t1["sourceReferences"])

    # 2. Contextual re-explanation ("explain again in simpler words") reuses topic memory
    t2 = ask_chat(client, "explain again in simpler words", sid, conv)
    assert t2["abstained"] is False, f"Abstained on contextual re-explain: {t2}"
    assert t2["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]
    assert "inertia" in t2["replyText"].lower() or "motion" in t2["replyText"].lower()

    # 3. Switching to a brand-new short topic ("banking of roads") right after a follow-up question
    #    must route to Teaching Agent, NOT scold the student in Concept Evaluation!
    t3 = ask_chat(client, "banking of roads", sid, conv)
    assert t3["abstained"] is False
    assert "teaching" in t3["agentsInvoked"]
    assert t3.get("evaluation") is None

    # 4. Another short topic switch ("carnot engine") across units (Unit 3 -> Unit 8)
    t4 = ask_chat(client, "carnot engine", sid, conv)
    assert t4["abstained"] is False
    assert "teaching" in t4["agentsInvoked"]
    assert any("Unit 8" in ref for ref in t4["sourceReferences"])

    # 5. Declarative comparison without '?' ("difference between speed and velocity")
    t5 = ask_chat(client, "difference between speed and velocity", sid, conv)
    assert t5["abstained"] is False
    assert "teaching" in t5["agentsInvoked"]
    assert t5.get("evaluation") is None


def test_tanglish_query_understood_and_answered_in_english(client):
    sid = f"reg_tang_{uuid.uuid4().hex[:8]}"
    data = ask_chat(client, "escape speed na enna", sid, "conv_tang")
    assert data["abstained"] is False
    assert data["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]
    assert any("Unit 6" in ref for ref in data["sourceReferences"])
    assert "escape" in data["replyText"].lower()


def test_worked_numerical_example_and_5_mark_derivation_completeness(client):
    sid = f"reg_num_{uuid.uuid4().hex[:8]}"

    # Worked numerical example request
    d_num = ask_chat(client, "Explain Newton second law with a numerical example", sid, "conv_num1")
    assert d_num["abstained"] is False
    combined_num = f"{d_num['replyText']} {' '.join(d_num.get('steps', []))}"
    assert re.search(r"\d+", combined_num), f"Expected numerical digits in example: {combined_num}"

    # 5-mark derivation completeness (no JSON truncation!)
    d_5m = ask_chat(client, "give 5 mark answer for work energy theorem", sid, "conv_num2")
    assert d_5m["abstained"] is False
    assert len(d_5m.get("steps", [])) >= 3, f"Expected >=3 derivation steps: {d_5m}"
    assert d_5m.get("formulaLatex"), "Expected LaTeX formula for 5-mark derivation"
    last_step = d_5m["steps"][-1].strip()
    assert len(last_step) > 12, f"Last step looks truncated: {last_step}"


def test_followup_misconception_still_evaluated_by_agent4(client):
    sid = f"reg_eval_{uuid.uuid4().hex[:8]}"
    conv = "conv_eval"

    t1 = ask_chat(client, "State Newton third law of motion", sid, conv, chapter_id="unit-3")
    assert t1["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]
    assert t1.get("followUpQuestion")

    t2 = ask_chat(
        client,
        "Because the heavier body exerts a much larger force on the lighter body",
        sid,
        conv,
    )
    assert "concept_evaluation" in t2["agentsInvoked"]
    assert t2["evaluation"]["verdict"] in ("misconception", "needs_retry", "partial")
