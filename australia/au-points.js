/* Australia skilled migration points — dual-system engine (Phase 2 skeleton).
 *
 * Scores one profile under BOTH points tables for subclasses 189/190/491:
 *  - "current": Schedule 6D as in force for applications lodged up to
 *    2027-06-30 (Home Affairs points table).
 *  - "new": Schedule 6D as substituted by the Migration Amendment
 *    (Points Test Reform) Regulations 2026 (F2026L01742, made 2026-12-10,
 *    registered 2026-12-15), for applications lodged from 2027-07-01.
 *
 * Pure functions, dual browser/Node export (same pattern as engine/crs.js).
 * Spec and sources: AU-PHASE2-SPEC.md.
 *
 * Two new-table inputs depend on ministerial instruments NOT yet made as of
 * 2026-12-16, and are modelled explicitly rather than guessed:
 *  - prioritySkills: boolean only (50 pts). No occupation list exists yet.
 *  - stateGroup: 1..5 for the new table (points = group * 5). No state has
 *    been assigned a group yet; the UI must present this as "if your state
 *    is in Group N", never as a per-state fact.
 */

"use strict";

function ageCurrent(age) {
  if (age >= 18 && age <= 24) return 25;
  if (age >= 25 && age <= 32) return 30;
  if (age >= 33 && age <= 39) return 25;
  if (age >= 40 && age <= 44) return 15;
  return 0;
}

function ageNew(age) {
  if (age >= 18 && age <= 20) return 35;
  if (age >= 21 && age <= 29) return 40;
  if (age >= 30 && age <= 33) return 32;
  if (age >= 34 && age <= 36) return 24;
  if (age >= 37 && age <= 39) return 16;
  if (age >= 40 && age <= 41) return 8;
  if (age >= 42 && age <= 43) return 4;
  return 0; // 44 gets no item under the new table; 45+ is not eligible
}

const ENGLISH_CURRENT = { competent: 0, proficient: 10, superior: 20 };
const ENGLISH_NEW = { competent: 0, proficient: 20, superior: 40 };

function overseasYearsPoints(years) {
  if (years >= 8) return 15;
  if (years >= 5) return 10;
  if (years >= 3) return 5;
  return 0;
}

function australianYearsPoints(years) {
  if (years >= 8) return 20;
  if (years >= 5) return 15;
  if (years >= 3) return 10;
  if (years >= 1) return 5;
  return 0;
}

// Current table: highest single education item. Specialist education is a
// separate +10 item under the current table only.
const EDUCATION_CURRENT = {
  doctorate: 20, bachelor: 15, diploma: 10, trade: 10, assessing: 10, none: 0,
};

// New table: education and priority skills are ONE part — highest item only.
function educationNew(p) {
  let best = 0;
  if (p.prioritySkills) best = Math.max(best, 50);
  const table = { doctorate: 50, bachelor: 20, diploma: 10, trade: 10, assessing: 10, none: 0 };
  best = Math.max(best, table[p.education] || 0);
  return best;
}

// Current partner items: single / citizen-or-PR partner / skilled partner
// (skills assessment + competent English + under 45) = 10; partner with
// competent English only = 5; otherwise 0. Derived from the same inputs
// as the new table: partnerSkilled flags the current-table skilled item,
// partnerEnglish uses the shared level names (competent+ earns the 5).
function partnerCurrent(p) {
  const s = p.partnerStatus;
  if (s === "single" || s === "citizen-pr") return 10;
  if (s === "skilled" || p.partnerSkilled) return 10;
  if (p.partnerEnglish && p.partnerEnglish !== "none") return 5;
  return 0;
}

// New partner items (highest one only). Degree x English matrix for a
// partner who is applying for the same subclass, is not an Australian
// citizen/PR and is under 45 (the caller encodes eligibility in the
// partnerStatus / partnerDegree / partnerEnglish inputs):
//   doctorate: superior 20, proficient 15, none 10
//   bachelor+: superior 15, proficient 10, none 5
//   no degree: superior 10, proficient 5,  none 0
// Single, or a citizen/PR partner, scores 20.
function partnerNew(p) {
  if (p.partnerStatus === "single" || p.partnerStatus === "citizen-pr") return 20;
  const degree = { doctorate: [20, 15, 10], bachelor: [15, 10, 5], none: [10, 5, 0] }[p.partnerDegree || "none"];
  // New-table columns are Superior / Proficient / Competent-or-less, so
  // "competent" maps to the same column as "none" (found by validation
  // case S2, 2026-12-16: previously it indexed undefined and returned NaN).
  const idx = { superior: 0, proficient: 1, competent: 2, none: 2 }[p.partnerEnglish || "none"];
  return degree[idx];
}

function scoreCurrent(p) {
  const parts = {};
  parts.age = ageCurrent(p.age);
  parts.english = ENGLISH_CURRENT[p.english] || 0;
  // Combined skilled-employment cap of 20 across overseas + Australian.
  parts.employment = Math.min(20,
    overseasYearsPoints(p.overseasExpYears || 0) +
    australianYearsPoints(p.australianExpYears || 0));
  parts.education = EDUCATION_CURRENT[p.education] || 0;
  parts.specialistEducation = p.specialistEducation ? 10 : 0;
  parts.australianStudy = p.australianStudy ? 5 : 0;
  parts.regionalStudy = p.regionalStudy ? 5 : 0;
  parts.communityLanguage = p.communityLanguage ? 5 : 0;
  parts.professionalYear = p.professionalYear ? 5 : 0;
  parts.partner = partnerCurrent(p);
  parts.nomination = p.visa === "190" ? 5 : p.visa === "491" ? 15 : 0;
  parts.total = Object.values(parts).reduce((a, b) => a + b, 0);
  return parts;
}

function scoreNew(p) {
  const parts = {};
  parts.age = ageNew(p.age);
  parts.english = ENGLISH_NEW[p.english] || 0;
  // One threshold only: >=24 months in the last 10 years in the nominated
  // or a closely related occupation; points by ANZSCO skill level.
  // Australian and overseas employment count the same; more years add 0.
  const months = p.employmentMonths || 0;
  parts.employment = months >= 24
    ? (p.employmentSkillLevel === 1 ? 20 : p.employmentSkillLevel === 2 ? 10 : 0)
    : 0;
  parts.education = educationNew(p);
  parts.australianStudy = p.australianStudy ? 5 : 0;
  // Regional study survives only for 190/491 under the new table.
  parts.regionalStudy = p.regionalStudy && p.visa !== "189" ? 5 : 0;
  parts.communityLanguage = p.communityLanguage ? 5 : 0;
  parts.partner = partnerNew(p);
  // Nomination: 189 = 0. For 190/491 the points follow the state's group
  // (Group 1 = 5 ... Group 5 = 25); groups not yet assigned by instrument.
  parts.nomination = p.visa === "189" ? 0 : (p.stateGroup || 0) * 5;
  parts.total = Object.values(parts).reduce((a, b) => a + b, 0);
  return parts;
}

function scoreBoth(p) {
  return { current: scoreCurrent(p), new: scoreNew(p) };
}

const api = { scoreCurrent, scoreNew, scoreBoth };
if (typeof module !== "undefined" && module.exports) module.exports = api;
if (typeof window !== "undefined") window.AU_POINTS = api;
