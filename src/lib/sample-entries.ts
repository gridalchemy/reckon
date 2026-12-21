import {
  clearDemoEntries,
  createEntry,
  createProject,
  listProjects,
  pruneEmptyProjects,
} from "@/lib/db"

/**
 * The sample entries: the 14 cards from the Library frames in Figma
 * (1239:950) plus the onboarding Sketch from the Entry Detail frame
 * (1179:642), so the app can be judged with real content instead of test
 * strings. Figma truncates context on the cards, so the full context,
 * options and rationale are written here to match.
 *
 * Dates are relative to the day they're loaded ("today" in Figma is Jun 5),
 * so the Library's Today / This week / Earlier buckets always have
 * something in them.
 *
 * Every entry is stored with `isDemo: 1`. This is the seed Demo Mode will
 * load in Phase D; until then, /dev/db has a button for it.
 */

interface SampleEntry {
  project?: string
  /** Days before today, and the time of day ("HH:mm"). */
  daysAgo: number
  time: string
  title: string
  context: string
  options: string[]
  /** Index into `options` of the leaning (Sketch) or chosen (Decision) one. */
  lean?: number
  /** Present on Decisions: when the seal was set, relative to today. */
  sealed?: { daysAgo: number; time: string }
  rationale: string
  tags: string[]
}

const SAMPLES: SampleEntry[] = [
  // ── Echo Redesign ─────────────────────────────────────────────────────────
  {
    project: "Echo Redesign",
    daysAgo: 1,
    time: "16:20",
    title: "Collapse onboarding to a single email field",
    context:
      "Drop-off at step 2 of onboarding is 41%. The form asks for role and team size before showing any of the product, so people leave before they've seen a reason to stay.",
    options: [
      "Single email field",
      "Keep role, drop team size",
      "Make step 2 skippable",
    ],
    lean: 0,
    sealed: { daysAgo: 0, time: "09:10" },
    rationale:
      "Role and team size only tune the empty states. We can ask for both later, in context, once someone has a reason to answer.",
    tags: ["onboarding", "activation"],
  },
  {
    project: "Echo Redesign",
    daysAgo: 0,
    time: "11:30",
    title: "What if onboarding was a single field?",
    context:
      "Riffing on the drop-off data: could the whole flow collapse into one input, with everything else asked later, in context, when it's actually needed?",
    options: [
      "One email field, then straight into the product",
      "Email plus a magic link, no password at all",
    ],
    rationale: "",
    tags: ["onboarding", "exploration"],
  },
  {
    project: "Echo Redesign",
    daysAgo: 0,
    time: "14:12",
    title: "What if onboarding was a single screen?",
    context:
      "Three steps feels like two too many. Name, workspace, done: could the whole thing fit on one screen? The risk is losing the guided feeling for less technical folks.",
    options: [
      "One screen — name + workspace",
      "Keep step two for SSO setup",
      "Progressive hints over three days",
    ],
    lean: 1,
    rationale:
      "Our audience skews technical. Cutting steps is the highest-leverage change; hints can come later without a redesign.",
    tags: ["onboarding", "simplicity", "Q3"],
  },
  {
    project: "Echo Redesign",
    daysAgo: 9,
    time: "10:05",
    title: "Keep the settings page on the old layout until Q4",
    context:
      "Restyling settings in the new visual language would cost ~2 weeks now, mid-redesign, for a page most people open twice a year.",
    options: [
      "Freeze until Q4",
      "Restyle it now with the rest",
      "Swap tokens only, keep the layout",
    ],
    lean: 0,
    sealed: { daysAgo: 8, time: "17:40" },
    rationale:
      "Two weeks on a low-traffic page is two weeks off onboarding. The old layout is dated, not broken.",
    tags: ["scope", "layout"],
  },
  {
    project: "Echo Redesign",
    daysAgo: 10,
    time: "15:45",
    title: "Empty states as tiny tutorials",
    context:
      "Every empty state currently says 'No data yet'. Each one could instead teach the single action that fills it, with one line of copy and one button.",
    options: [
      "One line of copy + one primary action",
      "A short looping illustration of the action",
      "Pre-filled sample content you can delete",
    ],
    lean: 0,
    rationale: "",
    tags: ["onboarding", "empty-states"],
  },

  // ── Design System ─────────────────────────────────────────────────────────
  {
    project: "Design System",
    daysAgo: 2,
    time: "13:00",
    title: "Standardize on a single 8px spacing scale",
    context:
      "Spacing values are split across an old 4px scale and ad-hoc pixel values; audits keep finding one-off gaps that don't match anything in Figma.",
    options: [
      "8px scale with 4px half-step",
      "Keep the 4px scale everywhere",
      "Fluid spacing with clamp()",
    ],
    lean: 0,
    sealed: { daysAgo: 1, time: "11:20" },
    rationale:
      "8px covers almost every layout; the 4px half-step keeps dense UI like tags and pills honest without reopening the door to one-offs.",
    tags: ["tokens", "spacing"],
  },
  {
    project: "Design System",
    daysAgo: 7,
    time: "09:30",
    title: "Ship focus-ring tokens before the component beta",
    context:
      "Three components ship custom focus styles; keyboard testing flagged two of them as near-invisible on the sunken surfaces.",
    options: [
      "Ship before beta",
      "Ship with the beta, fix after",
      "Leave focus styles per component",
    ],
    lean: 0,
    sealed: { daysAgo: 6, time: "16:05" },
    rationale:
      "Fixing focus after the beta means teams build on the broken ones first. One shared token is a day of work now.",
    tags: ["tokens", "a11y", "risk"],
  },
  {
    project: "Design System",
    daysAgo: 14,
    time: "12:15",
    title: "Icon set as a variable font instead of SVGs",
    context:
      "If icons shipped as a single variable font, weight could track text weight automatically instead of hand-picking a stroke width for every size.",
    options: [
      "Variable icon font with a weight axis",
      "Keep SVGs, add stroke-width tokens",
    ],
    rationale: "",
    tags: ["icons", "exploration"],
  },

  // ── Pricing Page ──────────────────────────────────────────────────────────
  {
    project: "Pricing Page",
    daysAgo: 1,
    time: "10:40",
    title: "Hold the pricing page test until Q3",
    context:
      "Two layout tests in one quarter risks muddying attribution, and the user interviews land in July.",
    options: ["Hold until Q3", "Run it now, alongside onboarding"],
    lean: 0,
    sealed: { daysAgo: 0, time: "08:45" },
    rationale:
      "A test we can't attribute is worse than no test. Waiting six weeks also lets the interviews shape what we test.",
    tags: ["pricing", "research"],
  },
  {
    project: "Pricing Page",
    daysAgo: 0,
    time: "15:05",
    title: "Tier cards with a visible usage meter",
    context:
      "Flat tier cards hide what you actually get. A meter inside the middle card could make the limits feel concrete instead of a list of numbers.",
    options: [
      "Meter on every tier",
      "Meter on the middle tier only",
      "Interactive slider that picks the tier for you",
    ],
    lean: 1,
    rationale: "",
    tags: ["pricing", "exploration"],
  },
  {
    project: "Pricing Page",
    daysAgo: 17,
    time: "14:30",
    title: "Annual toggle as the default state",
    context:
      "Competitors default the billing toggle to annual. Worth testing whether it reads as a dark pattern to our audience, or just as the better deal.",
    options: [
      "Default to annual",
      "Default to monthly",
      "No toggle, show both prices",
    ],
    rationale: "",
    tags: ["pricing", "conversion"],
  },

  // ── Unassigned ────────────────────────────────────────────────────────────
  {
    daysAgo: 0,
    time: "17:15",
    title: "Weekly design-crit ritual for open sketches",
    context:
      "Sketches pile up without a checkpoint. A Friday crit could sweep the week's open explorations in half an hour: lock it in, keep it open, or let it go.",
    options: ["30-minute Friday crit", "Async review thread instead"],
    rationale: "",
    tags: ["exploration"],
  },
  {
    daysAgo: 3,
    time: "11:00",
    title: "Say no to the marketing-site refresh request",
    context:
      "Growth asked for a two-week homepage polish. The current page converts fine and the redesign is two months out, so the polish would be thrown away.",
    options: [
      "Pass until redesign ships",
      "Do a one-day copy pass only",
      "Say yes and slip onboarding",
    ],
    lean: 0,
    sealed: { daysAgo: 2, time: "18:30" },
    rationale:
      "Polishing a page we're about to replace is the most expensive kind of work. Offered Growth the copy pass as a smaller win.",
    tags: ["scope", "website"],
  },
  {
    daysAgo: 9,
    time: "16:50",
    title: "Screenshot-first bug reports",
    context:
      "Users describe visual bugs in prose; triage burns time reconstructing. What if the report form led with a screenshot and asked for words second?",
    options: [
      "Screenshot required, description optional",
      "Built-in annotation on the screenshot",
      "Auto-attach a screen recording",
    ],
    rationale: "",
    tags: ["support", "exploration"],
  },
  {
    daysAgo: 21,
    time: "13:25",
    title: "Dark mode — is it worth it yet?",
    context:
      "Requests trickle in monthly. The token system would need a full second ramp audited for contrast before a single screen could switch.",
    options: [
      "Not yet: revisit after the redesign",
      "Ship the tokens now, the toggle later",
      "Follow the system setting only, no toggle",
    ],
    lean: 0,
    rationale: "",
    tags: ["tokens", "scope"],
  },
]

/** Today at `time`, minus `daysAgo` days, as a timestamp. */
function at(daysAgo: number, time: string): number {
  const [hours, minutes] = time.split(":").map(Number)
  const date = new Date()
  date.setDate(date.getDate() - daysAgo)
  date.setHours(hours, minutes, 0, 0)
  return date.getTime()
}

/**
 * Loads the sample entries. Safe to run again: earlier sample entries are
 * cleared first, and projects are reused by name.
 */
export async function loadSampleEntries(): Promise<number> {
  await clearDemoEntries()
  await pruneEmptyProjects()

  const projectIds = new Map<string, string>()
  for (const project of await listProjects()) {
    projectIds.set(project.name, project.id)
  }
  for (const name of new Set(SAMPLES.map((s) => s.project))) {
    if (name && !projectIds.has(name)) {
      projectIds.set(name, (await createProject(name)).id)
    }
  }

  for (const sample of SAMPLES) {
    const options = sample.options.map((text) => ({
      id: crypto.randomUUID(),
      text,
    }))
    const leaning = sample.lean === undefined ? undefined : options[sample.lean]
    await createEntry({
      title: sample.title,
      context: sample.context,
      options,
      choiceOptionId: leaning?.id,
      choice: sample.sealed ? leaning?.text : undefined,
      rationale: sample.rationale,
      state: sample.sealed ? "decision" : "sketch",
      projectId: sample.project ? projectIds.get(sample.project) : undefined,
      tags: sample.tags,
      createdAt: at(sample.daysAgo, sample.time),
      sealedAt: sample.sealed
        ? at(sample.sealed.daysAgo, sample.sealed.time)
        : undefined,
      isDemo: 1,
    })
  }
  return SAMPLES.length
}
