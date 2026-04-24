# Reliability & History UI Enhancements

You have requested three excellent improvements to ensure data integrity and improve the UX of the History page.

## Proposed Changes

### 1. Database Transactions (No Partial Updates)
Right now, if an upload fails midway through a batch (e.g., the internet drops), you might end up with half the products saved and half missing.
*   **The Fix:** We will wrap the entire `handleSaveAll` logic in a robust rollback block. 
*   Because we set up `ON DELETE CASCADE` in your database schema, if *any* error occurs during the saving of the products or variants, we will simply catch the error and execute `await supabase.from('upload_sessions').delete().eq('id', sessionId)`.
*   This instantly wipes out the incomplete batch from the database automatically. It's an "All or Nothing" approach!

### 2. History View Layout (Full Page Content)
You noted that the History modal overlay is not ideal because it covers the whole screen. You want it to sit within the main content area (leaving room for a future left sidebar navigation).
*   **The Fix:** We will ditch the `Dialog` popup. Instead, we will build a toggle state in the main Upload page.
*   When you click "Upload History", it will hide the Upload UI and render the History UI directly into the main page container. 
*   This ensures it naturally resizes to fit whatever space is left by your future left-hand menu, and provides infinite scrolling without feeling cramped in a popup box.

### 3. Custom Date Range Filter
*   **The Fix:** We will install the Shadcn `Calendar` and `Popover` components.
*   We will add a "Custom Range" option to the filter dropdown.
*   When selected, a beautiful Date Range Picker calendar will appear, allowing you to select an exact start and end date to filter your upload history.

## User Review Required

> [!IMPORTANT]
> By swapping out the Dialog for an in-page view, clicking "History" will temporarily hide your current upload work. Your current upload data will remain safely in the background (React state), so when you click "Back to Upload", you can resume exactly where you left off. 
> Does this approach sound good to you?
