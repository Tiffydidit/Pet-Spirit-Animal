import { describe, test, expect } from "bun:test";
import { api, authenticatedApi, signUpTestUser, expectStatus, connectWebSocket, connectAuthenticatedWebSocket, waitForMessage } from "./helpers";

describe("API Integration Tests", () => {
  // Shared state for chaining tests
  let deviceId: string;
  let mbtiAnswers: { question_id: number; answer: string }[];

  // ========== User Init Tests ==========

  test("Initialize or retrieve user by device_id", async () => {
    deviceId = `test-device-${Date.now()}`;
    const res = await api("/api/users/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
        timezone: "UTC",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user).toBeDefined();
    expect(data.has_spirit_animal).toBeDefined();
    expect(typeof data.has_spirit_animal).toBe("boolean");
  });

  test("Retrieve same user by device_id again", async () => {
    const res = await api("/api/users/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
        timezone: "UTC",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user).toBeDefined();
    expect(data.has_spirit_animal).toBeDefined();
  });

  test("Initialize user with missing device_id returns 400", async () => {
    const res = await api("/api/users/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timezone: "UTC",
      }),
    });
    await expectStatus(res, 400);
  });

  test("Initialize user with missing timezone returns 400", async () => {
    const res = await api("/api/users/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: `test-device-${Date.now()}`,
      }),
    });
    await expectStatus(res, 400);
  });

  // ========== User Profile Tests ==========

  test("Get user profile by device_id", async () => {
    const res = await api(`/api/users/profile?device_id=${deviceId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user).toBeDefined();
    expect(typeof data.user).toBe("object");
    expect(data.birth_chart).toBeDefined();
  });

  test("Get user profile without device_id returns 400", async () => {
    const res = await api(`/api/users/profile`);
    await expectStatus(res, 400);
  });

  test("Get user profile with nonexistent device_id returns 404", async () => {
    const res = await api(`/api/users/profile?device_id=nonexistent-device-id-${Date.now()}`);
    await expectStatus(res, 404);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  // ========== Birth Info Tests ==========

  test("Save birth info and calculate astrological signs", async () => {
    const res = await api("/api/users/birth-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
        birth_date: "1990-05-15",
        birth_time: "14:30",
        birth_location: "New York, USA",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user).toBeDefined();
    expect(data.birth_chart).toBeDefined();
  });

  test("Save birth info with only required fields", async () => {
    const testDeviceId = `test-device-${Date.now()}`;
    // First initialize the user
    await api("/api/users/init", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: testDeviceId,
        timezone: "UTC",
      }),
    });
    // Then save birth info
    const res = await api("/api/users/birth-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: testDeviceId,
        birth_date: "1985-03-20",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user).toBeDefined();
    expect(data.birth_chart).toBeDefined();
  });

  test("Save birth info with missing device_id returns 400", async () => {
    const res = await api("/api/users/birth-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        birth_date: "1990-05-15",
      }),
    });
    await expectStatus(res, 400);
  });

  test("Save birth info with missing birth_date returns 400", async () => {
    const res = await api("/api/users/birth-info", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 400);
  });

  // ========== MBTI Questions Tests ==========

  test("Get MBTI assessment questions", async () => {
    const res = await api("/api/mbti/questions");
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.questions).toBeDefined();
    expect(Array.isArray(data.questions)).toBe(true);
    expect(data.questions.length).toBeGreaterThan(0);
    // Store question IDs for later submission
    mbtiAnswers = data.questions.map((q: any) => ({
      question_id: q.id || 1,
      answer: "A",
    }));
  });

  // ========== MBTI Submit Tests ==========

  test("Submit MBTI answers and calculate type", async () => {
    // Ensure we have questions first
    if (!mbtiAnswers || mbtiAnswers.length === 0) {
      const qRes = await api("/api/mbti/questions");
      const qData = await qRes.json();
      mbtiAnswers = qData.questions.map((q: any) => ({
        question_id: q.id || 1,
        answer: "A",
      }));
    }

    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
        answers: mbtiAnswers,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.mbti_type).toBeDefined();
    expect(typeof data.mbti_type).toBe("string");
    expect(data.description).toBeDefined();
  });

  test("Submit MBTI without required device_id returns 400", async () => {
    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: [{ question_id: 1, answer: "A" }],
      }),
    });
    await expectStatus(res, 400);
  });

  test("Submit MBTI without required answers returns 400", async () => {
    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 400);
  });

  // ========== Spirit Animal Assign Tests ==========

  test("Assign spirit animal based on birth chart and MBTI", async () => {
    const res = await api("/api/spirit-animal/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
  });

  test("Assign spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  // ========== Spirit Animal Get Tests ==========

  test("Get spirit animal by device_id", async () => {
    const res = await api(`/api/spirit-animal?device_id=${deviceId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
  });

  test("Get spirit animal without device_id returns 400", async () => {
    const res = await api(`/api/spirit-animal`);
    await expectStatus(res, 400);
  });

  // ========== Spirit Animal Care Tests ==========

  test("Feed spirit animal", async () => {
    const res = await api("/api/spirit-animal/feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
    expect(data.message).toBeDefined();
  });

  test("Feed spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/feed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  test("Give water to spirit animal (hydrate)", async () => {
    const res = await api("/api/spirit-animal/hydrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
    expect(data.message).toBeDefined();
  });

  test("Hydrate spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/hydrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  test("Play with spirit animal", async () => {
    const res = await api("/api/spirit-animal/play", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
    expect(data.message).toBeDefined();
  });

  test("Play with spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/play", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  test("Apply stat decay to spirit animal", async () => {
    const res = await api("/api/spirit-animal/decay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
  });

  test("Apply decay to spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/decay", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  // ========== Spirit Animal Reset Tests ==========

  test("Delete spirit animal (reset)", async () => {
    const res = await api("/api/spirit-animal/reset", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.success).toBeDefined();
    expect(typeof data.success).toBe("boolean");
  });

  test("Delete spirit animal without required device_id returns 400", async () => {
    const res = await api("/api/spirit-animal/reset", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  // ========== Auth Utils Tests ==========

  test("Look up email by username", async () => {
    const res = await api("/api/auth-utils/email-by-username?username=testuser");
    // This endpoint may return 200 (found) or 404 (not found) depending on whether user exists
    // We test that the response is one of these valid codes
    await expectStatus(res, 200, 404);
    const data = await res.json();
    if (res.status === 200) {
      expect(data.email).toBeDefined();
      expect(typeof data.email).toBe("string");
    } else if (res.status === 404) {
      expect(data.error).toBeDefined();
    }
  });

  test("Look up email by username - missing username param returns 400", async () => {
    const res = await api("/api/auth-utils/email-by-username");
    await expectStatus(res, 400);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });

  test("Look up email by nonexistent username returns 404", async () => {
    const res = await api("/api/auth-utils/email-by-username?username=nonexistentuser123456789");
    await expectStatus(res, 404);
    const data = await res.json();
    expect(data.error).toBeDefined();
  });
});
