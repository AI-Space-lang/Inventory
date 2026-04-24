# Tasks: Reliability & History UI

## Phase 1: Setup & Dependencies
- [x] Install `date-fns` and `react-day-picker`.
- [x] Run `npx -y shadcn@latest add popover calendar`.

## Phase 2: Transaction Rollbacks
- [x] Update `handleSaveAll` in `src/app/upload/page.tsx`.
- [x] Add `await supabase.from('upload_sessions').delete().eq('id', sessionId)` inside the catch block if `sessionId` exists.

## Phase 3: History View Layout Refactor
- [x] Refactor `HistoryDialog` to `HistoryView` (removing Dialog wrappers).
- [x] Implement `isHistoryView` state in `src/app/upload/page.tsx`.
- [x] Conditionally render `HistoryView` instead of Upload UI when active.

## Phase 4: Custom Date Filter
- [x] Build a Date Range Picker inside `HistoryView` using `Popover` and `Calendar`.
- [x] Update filter logic to respect custom start and end dates.
