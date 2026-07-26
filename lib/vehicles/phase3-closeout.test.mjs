import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as fleetData from "../fleet-data.ts";
import {
  getLiveFleetOperationalStatusCounts,
  getLiveRecentActivity,
  getLiveUpcomingDeadlines,
  getLiveUpcomingDeadlinesCount,
} from "../fleet-live-data.ts";

describe("Phase 3 Step 6 — polish + close-out", () => {
  it("removes obsolete static upcomingDeadlines and recentActivity mocks", () => {
    assert.equal(
      Object.prototype.hasOwnProperty.call(fleetData, "upcomingDeadlines"),
      false
    );
    assert.equal(
      Object.prototype.hasOwnProperty.call(fleetData, "recentActivity"),
      false
    );
  });

  it("keeps static monthlyCosts helpers required by Dashboard costs card", () => {
    assert.ok(fleetData.fleetStats.monthlyCosts);
    assert.equal(typeof fleetData.formatCurrency, "function");
    assert.equal(typeof fleetData.formatRelativeTime, "function");
    assert.match(fleetData.formatCurrency(1000), /€|EUR|1/);
  });

  it("Dashboard status / deadlines / activity come from live store helpers", () => {
    const counts = getLiveFleetOperationalStatusCounts();
    assert.ok(counts.total >= 0);
    assert.equal(typeof getLiveUpcomingDeadlinesCount(), "number");
    assert.ok(Array.isArray(getLiveUpcomingDeadlines()));
    assert.ok(Array.isArray(getLiveRecentActivity()));
  });

  it("fleetStats remains costs-only (no vehicle-status mock fields)", () => {
    const keys = Object.keys(fleetData.fleetStats);
    assert.deepEqual(keys, ["monthlyCosts"]);
  });
});
