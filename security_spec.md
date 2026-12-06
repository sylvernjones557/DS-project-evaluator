# PEMS Security Specification (Phase 0: Payload-First Security TDD)

## 1. Core Data Invariants
1. **Strict Portal Isolation**: Only bootstrapped or registered administrators (`/admins/{uid}`) may read `/students` (PII), modify `/criteria`, `/eventConfig`, `/announcements`, `/projects`, `/admins`, or create/delete `/assignments`.
2. **Independent Evaluation Isolation**: Each evaluation in `/evaluations/{evalId}` belongs strictly to one `(projectId, judgeId)` pair (`evalId == projectId + '__' + judgeId`). A judge may ONLY `get` or `list` records where `resource.data.judgeEmail == request.auth.token.email.lower()`.
3. **Unassigned Project Blocking**: A judge may ONLY `get` or `list` a project in `/projects/{projectId}` if their verified, lowercased email is inside `resource.data.assignedJudgeEmails`.
4. **Student PII Isolation**: `/students/{studentId}` (emails, phone numbers) is strictly admin-only. Projects embed only non-PII summaries (`studentId`, `registerNo`, `name`, `role`) in a bounded array (`size() <= 6`).
5. **Terminal State Locking**: Once an evaluation reaches `status == 'submitted'`, a judge CANNOT modify it again. Only an administrator may reopen it (`status: 'reopened'`), recording `reopenedBy`, `reopenedAt`, and `reopenedReason`.
6. **Immutable Audit Trail**: Documents in `/auditLogs/{logId}` are strictly append-only (`allow update, delete: if false`).
7. **Temporal Integrity & Strict Schema**: All `createdAt`, `updatedAt`, `assignedAt`, and `timestamp` fields validate against `request.time`. Every write enforces `hasAll` + `hasOnly` (or `affectedKeys().hasOnly` on update) plus string `.size()` bounds.
8. **Verified Email Requirement**: Every authenticated rule requires `request.auth.token.email_verified == true`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: `{ auth: { email: "sylvesterjones557@gmail.com", email_verified: false } }` attempting to read `/students`. Expected: `PERMISSION_DENIED`.
2. **Self-Assigned Admin Role**: Normal user creating `/users/{uid}` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
3. **Role Escalation Update**: Normal user updating `/users/{uid}` with `{ role: "admin" }`. Expected: `PERMISSION_DENIED`.
4. **Cross-Judge Evaluation Read**: Judge A calling `get` or `list` on `/evaluations/proj1__judgeB`. Expected: `PERMISSION_DENIED`.
5. **Unassigned Project Read**: Judge A calling `get` on `/projects/proj2` where Judge A is not in `assignedJudgeEmails`. Expected: `PERMISSION_DENIED`.
6. **Student PII Exfiltration**: Judge A calling `list` on `/students`. Expected: `PERMISSION_DENIED`.
7. **Silent Post-Submission Edit**: Judge A updating `/evaluations/proj1__judgeA` after `status == 'submitted'` to alter `totalScore`. Expected: `PERMISSION_DENIED`.
8. **Shadow Field Injection**: Judge A updating `/evaluations/proj1__judgeA` with extra field `{ isVerified: true }`. Expected: `PERMISSION_DENIED`.
9. **Score Out-of-Bounds Poisoning**: Judge A saving `totalScore: 9999` or negative `totalScore: -5` or `totalScore > maxScore`. Expected: `PERMISSION_DENIED`.
10. **Immutable Field Mutation**: Judge A changing `judgeEmail` or `projectId` on `/evaluations/proj1__judgeA`. Expected: `PERMISSION_DENIED`.
11. **Audit Trail Tampering**: Admin or Judge calling `update` or `delete` on `/auditLogs/{logId}`. Expected: `PERMISSION_DENIED`.
12. **ID Poisoning & Timestamp Forgery**: Creating `/projects/invalid$id..1500chars` or backdating `createdAt` to a client timestamp. Expected: `PERMISSION_DENIED`.
