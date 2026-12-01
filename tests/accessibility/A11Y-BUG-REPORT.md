# Dai Hire Me -- Accessibility Bug Report

------------------------------------------------------------------------

## BUG-A11Y-001 -- Insufficient colour contrast on the home page

-   **Related test case:** TC_A11Y_01 -- Automated WCAG 2.1 A/AA scan of
    home page
-   **Severity:** Serious
-   **Priority:** High
-   **Status:** Open
-   **WCAG reference:** WCAG 2.1 -- 1.4.3 Contrast (Minimum), Level AA

### Description

The automated axe scan reported multiple elements whose foreground and
background colours do not meet the WCAG AA minimum contrast ratio.

### Steps to reproduce

1.  Start the Dai Hire Me application.
2.  Open the home page in Chromium.
3.  Run the accessibility scan using axe-core with WCAG 2.1 A and AA
    rules.
4.  Review the `color-contrast` violations.

### Actual result

Axe reported insufficient contrast, including:

  ------------------------------------------------------------------------
  Affected element             Measured contrast         Required contrast
  -------------------- ------------------------- -------------------------
  Sign Up button                          2.49:1                     4.5:1
  (`#registerBtn`) --                            
  white on `#ff7f50`                             

  Search button --                        2.49:1                     4.5:1
  white on `#ff7f50`                             

  Statistics labels                       2.41:1                     4.5:1
  (`.stat-label`)                                

  Filter labels                           2.33:1                     4.5:1
  (`#filterType`,                                
  `#filterCategory`,                             
  `#filterSort`)                                 

  Job metadata and            Reported by axe as     4.5:1 for normal text
  salary labels                     insufficient 
  ------------------------------------------------------------------------

### Expected result

Normal text should have a contrast ratio of at least 4.5:1 against its
background. Large text should have at least 3:1.

### User impact

People with low vision or colour-vision deficiencies may have difficulty
reading important text and identifying controls.

------------------------------------------------------------------------

## BUG-A11Y-002 -- Job cards have an accessible-name mismatch

-   **Related test case:** TC_A11Y_01 -- Automated WCAG 2.1 A/AA scan of
    home page
-   **Severity:** Serious
-   **Priority:** High
-   **Status:** Open
-   **WCAG reference:** WCAG 2.1 -- 2.5.3 Label in Name, Level A

### Description

Axe reported `label-content-name-mismatch` for the job cards. The cards
have an `aria-label` such as "View Data Engineer at F1Soft
International", but the visible text inside the card is not included in
the accessible name.

### Steps to reproduce

1.  Open the home page.
2.  Run the axe accessibility scan.
3.  Review the `label-content-name-mismatch` results for job cards.

### Actual result

Axe reported this issue for the following job-card elements:

-   `div[onclick="viewJob(13)"]`
-   `div[onclick="viewJob(12)"]`
-   `div[onclick="viewJob(11)"]`
-   `div[onclick="viewJob(4)"]`
-   `div[onclick="viewJob(1)"]`

The reported accessible names include text such as "View Data Engineer
at F1Soft International" but do not include the visible card text.

### Expected result

The accessible name of each interactive job card should include its
visible text so that assistive technology users receive a name
consistent with the visible label.

### User impact

Screen-reader and voice-control users may encounter a mismatch between
the visible card content and the name exposed to assistive technology.

------------------------------------------------------------------------

## BUG-A11Y-004 -- Keyboard focus indicator may not be visible

-   **Related test case:** TC_A11Y_04 -- Keyboard navigation and visible
    focus
-   **Severity:** To be confirmed
-   **Priority:** High
-   **Status:** Needs investigation
-   **WCAG reference:** WCAG 2.1 -- 2.4.7 Focus Visible (Level AA)

### Description

The keyboard-navigation test found that the focused element's computed
`outline-style` was `none`.

### Steps to reproduce

1.  Open the home page.
2.  Use the Tab key to move keyboard focus to the tested interactive
    element.
3.  Inspect the element's computed focus styles.

### Actual result

The test assertion failed:

``` text
Expected: not "none"
Received: "none"
```

### Expected result

Keyboard focus should be visually identifiable when users navigate
through interactive controls.

### User impact

Users who rely on a keyboard may lose track of their current position on
the page if no visible focus indicator is provided.

------------------------------------------------------------------------

## BUG-A11Y-005 -- Job cards do not open through Enter and Space keyboard activation

-   **Related test case:** TC_A11Y_05 -- Job cards support keyboard
    activation
-   **Severity:** High
-   **Priority:** High
-   **Status:** Open -- reproduce and confirm
-   **WCAG reference:** WCAG 2.1 -- 2.1.1 Keyboard (Level A)

### Description

The keyboard activation test attempted to open a job card using Enter
and Space, but the job detail modal remained hidden.

### Steps to reproduce

1.  Open the home page and locate a visible job card.
2.  Focus the job card using the keyboard.
3.  Press Enter.
4.  Check whether the job detail modal opens.
5.  Close the modal if it opened.
6.  Focus the job card again and press Space.
7.  Check whether the modal opens.

### Actual result

The test reported that `#jobModal` remained hidden after both activation
attempts.

### Expected result

A keyboard user should be able to activate a job card using Enter and
Space, consistent with the button-like interaction exposed by the card.

### User impact

Users who cannot use a mouse may be unable to open job details.

------------------------------------------------------------------------

## BUG-A11Y-006 -- Job detail modal does not provide the expected accessible name

-   **Related test case:** TC_A11Y_06 -- Modal has accessible name and
    manages focus
-   **Severity:** High
-   **Priority:** High
-   **Status:** Open -- reproduce and confirm
-   **WCAG references:** WCAG 2.1 -- 2.1.2 No Keyboard Trap (Level A),
    2.4.3 Focus Order (Level A), 4.1.2 Name, Role, Value (Level A)

### Description

The modal test found that the job detail dialog did not expose an
accessible name, focus did not move into the dialog when it opened, and
focus did not return to the invoking job card after it closed.

### Steps to reproduce

1.  Open the home page.
2.  Open a job detail modal.
3.  Inspect the dialog's accessible name.
4.  Check the currently focused element.
5.  Close the modal.
6.  Check whether focus returns to the job card that opened it.

### Actual result

The test reported:

-   Dialog accessible-name check: `false`
-   Focus inside dialog check: `false`
-   Invoking job card focused after closing: assertion failed

### Expected result

The dialog should have a meaningful accessible name. When opened,
keyboard focus should move to an appropriate element inside it. When
closed, focus should return to the control that opened it. Keyboard
users should be able to navigate the dialog without becoming trapped.

### User impact

Screen-reader users may not be informed that the dialog has opened or
what it represents. 

