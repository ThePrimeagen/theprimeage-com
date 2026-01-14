import { describe, it, expect } from "vitest";
import { getVoteWeight, canUserPost, isAdminOrMod, type User } from "./types";

describe("getVoteWeight", () => {
  describe("membership tier weight", () => {
    it("returns 1 for no membership tier", () => {
      expect(getVoteWeight(null, 0)).toBe(1);
    });

    it("returns 2 for prime tier", () => {
      expect(getVoteWeight("prime", 0)).toBe(2);
    });

    it("returns 2 for t1 tier", () => {
      expect(getVoteWeight("t1", 0)).toBe(2);
    });

    it("returns 2 for youtube_member tier", () => {
      expect(getVoteWeight("youtube_member", 0)).toBe(2);
    });

    it("returns 4 for t2 tier", () => {
      expect(getVoteWeight("t2", 0)).toBe(4);
    });

    it("returns 10 for t3 tier", () => {
      expect(getVoteWeight("t3", 0)).toBe(10);
    });
  });

  describe("karma bonus", () => {
    it("returns +0 bonus for karma < 100", () => {
      expect(getVoteWeight(null, 0)).toBe(1);
      expect(getVoteWeight(null, 50)).toBe(1);
      expect(getVoteWeight(null, 99)).toBe(1);
    });

    it("returns +1 bonus for karma 100-499", () => {
      expect(getVoteWeight(null, 100)).toBe(2);
      expect(getVoteWeight(null, 250)).toBe(2);
      expect(getVoteWeight(null, 499)).toBe(2);
    });

    it("returns +2 bonus for karma 500-999", () => {
      expect(getVoteWeight(null, 500)).toBe(3);
      expect(getVoteWeight(null, 750)).toBe(3);
      expect(getVoteWeight(null, 999)).toBe(3);
    });

    it("returns +5 bonus for karma 1000-9999", () => {
      expect(getVoteWeight(null, 1000)).toBe(6);
      expect(getVoteWeight(null, 5000)).toBe(6);
      expect(getVoteWeight(null, 9999)).toBe(6);
    });

    it("returns +10 bonus for karma >= 10000", () => {
      expect(getVoteWeight(null, 10000)).toBe(11);
      expect(getVoteWeight(null, 50000)).toBe(11);
    });
  });

  describe("combined tier and karma", () => {
    it("combines t3 tier (10) with max karma bonus (+10)", () => {
      expect(getVoteWeight("t3", 10000)).toBe(20);
    });

    it("combines prime tier (2) with 500 karma bonus (+2)", () => {
      expect(getVoteWeight("prime", 500)).toBe(4);
    });

    it("combines t2 tier (4) with 1000 karma bonus (+5)", () => {
      expect(getVoteWeight("t2", 1000)).toBe(9);
    });

    it("handles negative karma without bonus", () => {
      expect(getVoteWeight("t1", -50)).toBe(2);
      expect(getVoteWeight(null, -100)).toBe(1);
    });
  });
});

describe("canUserPost", () => {
  it("returns true for karma >= -100", () => {
    expect(canUserPost(0)).toBe(true);
    expect(canUserPost(100)).toBe(true);
    expect(canUserPost(-100)).toBe(true);
    expect(canUserPost(-50)).toBe(true);
  });

  it("returns false for karma < -100", () => {
    expect(canUserPost(-101)).toBe(false);
    expect(canUserPost(-200)).toBe(false);
    expect(canUserPost(-1000)).toBe(false);
  });

  it("allows posting at exactly -100 karma", () => {
    expect(canUserPost(-100)).toBe(true);
  });
});

describe("isAdminOrMod", () => {
  const baseUser: User = {
    id: "test-id",
    provider: "twitch",
    provider_id: "123",
    display_name: "TestUser",
    profile_icon: null,
    membership_tier: null,
    membership_expires_at: null,
    karma: 0,
    accepted_posts: 0,
    rejected_posts: 0,
    total_posts: 0,
    is_admin: 0,
    is_vip: 0,
    created_at: Date.now(),
    updated_at: Date.now(),
  };

  it("returns false for null user", () => {
    expect(isAdminOrMod(null)).toBe(false);
  });

  it("returns false for regular user", () => {
    expect(isAdminOrMod(baseUser)).toBe(false);
  });

  it("returns true for admin user", () => {
    const adminUser: User = { ...baseUser, is_admin: 1 };
    expect(isAdminOrMod(adminUser)).toBe(true);
  });

  it("returns true for VIP user", () => {
    const vipUser: User = { ...baseUser, is_vip: 1 };
    expect(isAdminOrMod(vipUser)).toBe(true);
  });

  it("returns true for user who is both admin and VIP", () => {
    const superUser: User = { ...baseUser, is_admin: 1, is_vip: 1 };
    expect(isAdminOrMod(superUser)).toBe(true);
  });
});
