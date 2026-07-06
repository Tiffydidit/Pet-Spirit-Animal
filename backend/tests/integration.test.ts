import { describe, test, expect } from "bun:test";
import { api, authenticatedApi, signUpTestUser, expectStatus, connectWebSocket, connectAuthenticatedWebSocket, waitForMessage } from "./helpers";

describe("API Integration Tests", () => {
  // Shared state for chaining tests
  let userId: string;
  let deviceId: string;
  let authToken: string;
  let mbtiAnswers: { question_id: string; answer: string }[];

  // ========== User Registration Tests ==========

  test("Register or retrieve user by device_id", async () => {
    deviceId = `test-device-${Date.now()}`;
    const res = await api("/api/users/register", {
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
    expect(data.user.id).toBeDefined();
    expect(data.user.device_id).toBe(deviceId);
    expect(data.is_new).toBeDefined();
    userId = data.user.id;
  });

  test("Retrieve same user by device_id returns is_new=false", async () => {
    const res = await api("/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        device_id: deviceId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.user.id).toBe(userId);
    expect(data.is_new).toBe(false);
  });

  test("Register with missing device_id returns 400", async () => {
    const res = await api("/api/users/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timezone: "UTC",
      }),
    });
    await expectStatus(res, 400);
  });

  // ========== Birth Chart Tests ==========

  test("Create birth chart for user", async () => {
    const res = await api("/api/birth-chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        birth_date: "1990-05-15",
        birth_time: "14:30",
        birth_city: "New York",
        birth_country: "USA",
        latitude: 40.7128,
        longitude: -74.006,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.birth_profile).toBeDefined();
    expect(data.birth_profile.id).toBeDefined();
    expect(data.birth_profile.user_id).toBe(userId);
    expect(data.birth_profile.sun_sign).toBeDefined();
    expect(data.birth_profile.moon_sign).toBeDefined();
    expect(data.birth_profile.mercury_sign).toBeDefined();
    expect(data.birth_profile.venus_sign).toBeDefined();
    expect(data.birth_profile.mars_sign).toBeDefined();
    expect(data.birth_profile.jupiter_sign).toBeDefined();
    expect(data.birth_profile.saturn_sign).toBeDefined();
  });

  test("Create birth chart without required birth_date returns 400", async () => {
    const res = await api("/api/birth-chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
      }),
    });
    await expectStatus(res, 400);
  });

  test("Create birth chart without required user_id returns 400", async () => {
    const res = await api("/api/birth-chart", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        birth_date: "1990-05-15",
      }),
    });
    await expectStatus(res, 400);
  });

  test("Get birth chart for user", async () => {
    const res = await api(`/api/birth-chart/${userId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.birth_profile).toBeDefined();
    expect(data.birth_profile.user_id).toBe(userId);
  });

  test("Get birth chart for nonexistent user returns null", async () => {
    const fakeUserId = "nonexistent-user-id";
    const res = await api(`/api/birth-chart/${fakeUserId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.birth_profile).toBe(null);
  });

  // ========== MBTI Tests ==========

  test("Get MBTI assessment questions", async () => {
    const res = await api("/api/mbti/questions");
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.questions).toBeDefined();
    expect(Array.isArray(data.questions)).toBe(true);
    expect(data.questions.length).toBeGreaterThan(0);
    // Store question IDs for later submission
    mbtiAnswers = data.questions.map((q: any) => ({
      question_id: q.id,
      answer: "A",
    }));
  });

  test("Submit MBTI answers and compute type", async () => {
    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        answers: mbtiAnswers,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.mbti_result).toBeDefined();
    expect(data.mbti_result.id).toBeDefined();
    expect(data.mbti_result.mbti_type).toBeDefined();
    expect(data.mbti_result.dimension_scores).toBeDefined();
  });

  test("Submit MBTI without required user_id returns 400", async () => {
    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        answers: mbtiAnswers,
      }),
    });
    await expectStatus(res, 400);
  });

  test("Submit MBTI without required answers returns 400", async () => {
    const res = await api("/api/mbti/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
      }),
    });
    await expectStatus(res, 400);
  });

  test("Get MBTI result for user", async () => {
    const res = await api(`/api/mbti/${userId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.mbti_result).toBeDefined();
    expect(data.mbti_result.mbti_type).toBeDefined();
  });

  test("Get MBTI result for nonexistent user returns null", async () => {
    const fakeUserId = "nonexistent-user-id";
    const res = await api(`/api/mbti/${fakeUserId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.mbti_result).toBe(null);
  });

  // ========== Spirit Animal Tests ==========

  test("Assign spirit animal based on birth chart and MBTI", async () => {
    const res = await api("/api/spirit-animal/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
    expect(data.pet).toBeDefined();
  });

  test("Assign spirit animal without required user_id returns 400", async () => {
    const res = await api("/api/spirit-animal/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  test("Get spirit animal for user", async () => {
    const res = await api(`/api/spirit-animal/${userId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBeDefined();
  });

  test("Get spirit animal for nonexistent user returns null", async () => {
    const fakeUserId = "nonexistent-user-id";
    const res = await api(`/api/spirit-animal/${fakeUserId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.spirit_animal).toBe(null);
  });

  // ========== Pet Care Tests ==========

  test("Get pet state for user", async () => {
    const res = await api(`/api/pet/${userId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
  });

  test("Get pet state for nonexistent user returns null", async () => {
    const fakeUserId = "nonexistent-user-id";
    const res = await api(`/api/pet/${fakeUserId}`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBe(null);
  });

  test("Feed pet", async () => {
    const res = await api(`/api/pet/${userId}/care`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "feed",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
    expect(data.event).toBeDefined();
  });

  test("Water pet", async () => {
    const res = await api(`/api/pet/${userId}/care`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "water",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
    expect(data.event).toBeDefined();
  });

  test("Play with pet", async () => {
    const res = await api(`/api/pet/${userId}/care`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "play",
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
    expect(data.event).toBeDefined();
  });

  test("Pet care without required action returns 400", async () => {
    const res = await api(`/api/pet/${userId}/care`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  test("Pet care with invalid action returns 400", async () => {
    const res = await api(`/api/pet/${userId}/care`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "invalid-action",
      }),
    });
    await expectStatus(res, 400);
  });

  test("Apply weekly growth tick to pet", async () => {
    const res = await api(`/api/pet/${userId}/grow`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
    expect(data.grew).toBeDefined();
    expect(typeof data.grew).toBe("boolean");
    expect(data.growth_delta).toBeDefined();
    expect(typeof data.growth_delta).toBe("number");
  });

  test("Rename pet", async () => {
    const newName = `TestPet-${Date.now()}`;
    const res = await api(`/api/pet/${userId}/rename`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newName,
      }),
    });
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.pet).toBeDefined();
    expect(data.pet.name).toBe(newName);
  });

  test("Rename pet without required name returns 400", async () => {
    const res = await api(`/api/pet/${userId}/rename`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await expectStatus(res, 400);
  });

  // ========== User Status Tests ==========

  test("Get full user status", async () => {
    const res = await api(`/api/user/${userId}/status`);
    await expectStatus(res, 200);
    const data = await res.json();
    expect(data.has_birth_profile).toBeDefined();
    expect(typeof data.has_birth_profile).toBe("boolean");
    expect(data.has_mbti).toBeDefined();
    expect(typeof data.has_mbti).toBe("boolean");
    expect(data.has_spirit_animal).toBeDefined();
    expect(typeof data.has_spirit_animal).toBe("boolean");
    expect(data.has_pet).toBeDefined();
    expect(typeof data.has_pet).toBe("boolean");
    expect(data.birth_profile).toBeDefined();
    expect(data.mbti_result).toBeDefined();
    expect(data.spirit_animal).toBeDefined();
    expect(data.pet).toBeDefined();
  });

  test("Get user status for nonexistent user", async () => {
    const fakeUserId = "nonexistent-user-id";
    const res = await api(`/api/user/${fakeUserId}/status`);
    await expectStatus(res, 200);
    const data = await res.json();
    // Should still return a status object, but with nulls/empty data
    expect(data.has_birth_profile).toBe(false);
    expect(data.has_mbti).toBe(false);
    expect(data.has_spirit_animal).toBe(false);
    expect(data.has_pet).toBe(false);
  });
});
