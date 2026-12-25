import os
import time
import uuid
import httpx
import pytest
from deepeval import assert_test
from deepeval.metrics import AnswerRelevancyMetric, FaithfulnessMetric
from deepeval.test_case import LLMTestCase
from evals.gemini_judge import GeminiEvalJudge

BASE_URL = os.getenv("EVAL_BASE_URL", "http://localhost:3000")
ADMIN_PASSCODE = os.getenv("ADMIN_DEMO_PASSCODE", "physimate-admin-2026")


@pytest.fixture(scope="module")
def judge():
    return GeminiEvalJudge("gemini-3.5-flash-lite")


@pytest.fixture(scope="module")
def client():
    with httpx.Client(base_url=BASE_URL, timeout=75.0) as c:
        # Warm up Next.js dev route compilation & 2,171-chunk index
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


# ---------------------------------------------------------------------------
# 1. Agent 1 (Orchestrator) + Agent 2 (Query Understanding) + Agent 3 (Teaching)
#    Evaluated with DeepEval AnswerRelevancy & Faithfulness metrics!
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "question,chapter_id,expected_unit_hint,expected_context",
    [
        (
            "State the Parallel Axis Theorem and write its formula.",
            "unit-5",
            "Unit 5",
            "Parallel Axis Theorem states that the moment of inertia I of a body about any axis is equal to the sum of its moment of inertia Ic about a parallel axis through its centre of mass and the product of mass M and square of perpendicular distance d between the two axes: I = Ic + Md^2.",
        ),
        (
            "Derive escape speed of Earth and state its approximate value.",
            "unit-6",
            "Unit 6",
            "Escape speed is the minimum speed required by an object to escape Earth's gravitational field. Using conservation of mechanical energy, ve = sqrt(2gR), which is approximately 11.2 km/s for Earth.",
        ),
        (
            "What is the efficiency formula of a Carnot heat engine and what unit must temperature be in?",
            "unit-8",
            "Unit 8",
            "Efficiency of a Carnot engine is eta = 1 - (T2 / T1), where T1 is the source temperature and T2 is the sink temperature, both measured in Kelvin.",
        ),
    ],
)
def test_agent1_2_3_teaching_deepeval(client, judge, question, chapter_id, expected_unit_hint, expected_context):
    sid = f"eval_teach_{uuid.uuid4().hex[:8]}"
    data = ask_chat(client, question, sid, "conv_teach", chapter_id=chapter_id)

    # Conditional routing check: ONLY orchestrator -> query_understanding -> teaching
    assert data["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]
    assert data["abstained"] is False
    assert any(expected_unit_hint in ref for ref in data["sourceReferences"]), (
        f"Expected {expected_unit_hint} in citations: {data['sourceReferences']}"
    )
    assert data.get("followUpQuestion"), "Teaching Agent must ask a conceptual follow-up question"

    actual_output = f"{data['replyText']}\nFormula: {data.get('formulaLatex', '')}\nSteps: {'; '.join(data.get('steps', []))}"

    test_case = LLMTestCase(
        input=question,
        actual_output=actual_output,
        retrieval_context=[expected_context],
    )

    relevancy = AnswerRelevancyMetric(threshold=0.7, model=judge, include_reason=True)
    faithfulness = FaithfulnessMetric(threshold=0.7, model=judge, include_reason=True)
    assert_test(test_case, [relevancy, faithfulness])


# ---------------------------------------------------------------------------
# 2. Zero-Hallucination Abstention Check (Out-of-Syllabus Queries)
# ---------------------------------------------------------------------------
@pytest.mark.parametrize(
    "bad_question",
    [
        "Who won the 2023 cricket world cup?",
        "Write a Python Flask authentication app.",
    ],
)
def test_zero_hallucination_abstention(client, bad_question):
    sid = f"eval_abs_{uuid.uuid4().hex[:8]}"
    data = ask_chat(client, bad_question, sid, "conv_abs")
    assert data["abstained"] is True, f"Expected abstention for: {bad_question}"
    assert "human_escalation" in data["agentsInvoked"]
    assert data["escalation"]["requiresStudentConsent"] is True


# ---------------------------------------------------------------------------
# 3. Agent 4 (Concept Evaluation) + Agent 5 (Human Escalation) Multi-Turn Loop
# ---------------------------------------------------------------------------
def test_agent4_evaluation_and_agent5_escalation_loop(client):
    sid = f"eval_loop_{uuid.uuid4().hex[:8]}"
    conv = "conv_loop"

    # Turn 1: Teaching Agent explains Gravitation / Free fall
    t1 = ask_chat(client, "Explain escape speed in gravitation", sid, conv, chapter_id="unit-6")
    assert t1["agentsInvoked"] == ["orchestrator", "query_understanding", "teaching"]

    # Turn 2: Student replies with classic misconception -> triggers Agent 4 (Concept Evaluation)
    t2 = ask_chat(client, "Because gravity pulls both objects equally", sid, conv)
    assert "concept_evaluation" in t2["agentsInvoked"]
    assert t2["evaluation"]["verdict"] == "misconception"
    assert t2["evaluation"]["detectedMisconception"]

    # Turn 3: Student stays confused -> triggers Agent 4 + Agent 5 (Human Escalation, consent required!)
    t3 = ask_chat(client, "I am still confused, don't know", sid, conv)
    assert "concept_evaluation" in t3["agentsInvoked"]
    assert "human_escalation" in t3["agentsInvoked"]
    assert t3["escalation"]["requiresStudentConsent"] is True
    assert "WhatsApp Group" in t3["escalation"]["teacherHandoffSummary"]["suggestedSlotWindow"]


# ---------------------------------------------------------------------------
# 4. Agent 5 Direct Escalation Routing (Skips Teaching & Evaluation)
# ---------------------------------------------------------------------------
def test_agent5_direct_teacher_request(client):
    sid = f"eval_esc_{uuid.uuid4().hex[:8]}"
    data = ask_chat(client, "I want to talk to Sir on Google Meet", sid, "conv_esc")
    assert data["agentsInvoked"] == ["orchestrator", "query_understanding", "human_escalation"]
    assert data["escalation"]["shouldOfferTeacher"] is True
    assert data["escalation"]["requiresStudentConsent"] is True


# ---------------------------------------------------------------------------
# 5. Observability + Positive/Negative Feedback + Admin Security
# ---------------------------------------------------------------------------
def test_observability_feedback_and_admin_lock(client):
    sid = f"eval_obs_{uuid.uuid4().hex[:8]}"
    chat = ask_chat(client, "Define Simple Harmonic Motion", sid, "conv_obs", chapter_id="unit-10")
    trace_id = chat["traceId"]
    assert trace_id

    fb = client.post(
        "/api/response-feedback",
        json={"traceId": trace_id, "rating": "positive", "comment": "Accurate textbook definition!"},
    )
    assert fb.status_code == 200

    # Admin must block unauthenticated access
    assert client.get("/api/admin/traces").status_code == 403

    # Admin with passcode sees trace + linked feedback
    admin = client.get("/api/admin/traces", headers={"x-admin-passcode": ADMIN_PASSCODE})
    assert admin.status_code == 200
    body = admin.json()
    assert trace_id in body["feedbackByTrace"]
    assert body["feedbackByTrace"][trace_id]["rating"] == "positive"
