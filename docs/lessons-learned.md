# Lessons learned

**Last updated:** 2026-12-29. **Covers:** pull requests 34 to 44, which redrew the six homes, added heating, power and the lodge refuge, and added the story of change.

This is for whoever works on the project next, person or AI tool. It records what cost time or caused mistakes. The rules for changing the design are in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Designing the homes

- **Look at the picture before trusting the checks.** The first six homes passed every check and still looked like rectangles side by side. Whether a home is worth living in is a judgement for a person.
- **Keep the joins small.** Every extra outside surface loses heat and costs money to build. An interesting shape has to earn its extra wall, roof and floor.
- **Draw how people get upstairs.** Two-storey homes were drawn without stairs at first. Ask of every home: how do you get in, get up, get out and carry things?
- **Give services a place.** Heat pumps, batteries, stoves, flues and fuel take up room, and they affect each other. Moving the lodge chimney meant moving solar panels, and a thicker roof changed how many panels fitted.
- **Plan for the coldest night without power.** That question changed more than the average heating figures did. It led to the lodge refuge and the steps for emptying the water pipes.

## Keeping the site consistent

- **Old wording outlives the design.** The home page said the editor did not exist while linking to it. The Cedar Accessible page said no home had an accessible bathroom after two had been redrawn with one. When a home changes, search the pages and docs for sentences about it.
- **Leave out phase numbers and counts that will go stale.** Describe what exists now, and link to the phase reports for history.
- **Guidance can be in several places.** The advice about "a person acting the part" was in both a document and a page. Search before calling a wording change finished.

## Accessibility

- **Test every page in dark mode.** Eleven pages had text too faint to read, some as low as 1.1 to 1. Nobody noticed because only some pages were tested in dark mode. The browser check now covers all of them.
- **Name colours by what they sit behind.** `--paper` goes behind drawings and always stays light. `--panel` goes behind text and follows the colour scheme. Using one for the other caused most of the fault.
- **Prove that a new check can fail.** The dark mode check was run against the old styles first, and failed on exactly the pages with the fault.
- **Automated checks are the minimum.** They do not cover text inside drawings or most hover colours. No page has been tested with a screen reader or by disabled people as part of this work.

## Page weight

- **The budget is 7.75 MB, and it was nearly full.** After pull request 43 the site is about 7,876 KB of 7,936 KB. Make room before adding a page or drawing; do not raise the limit.
- **Save space in how drawings are written, not in what they show.** `tools/lib/svg-compact.mjs` shortens the numbers and joins separate shapes of the same colour. Compare the drawings as images before and after any change to it.

## Writing about people and sources

- **Open the source, not only the link.** Two of the five sources in the story of change refused automated access. A search then found a different figure for one claim. Say which sources were read and which were not.
- **Keep voices apart.** Say what a source says, what we take from it, and what comes from elsewhere. Never suggest that a person or Nation has reviewed or endorsed the project when they have not.
- **Relationships come before sites.** Territory, treaties and Indigenous relationships are in stage 1 of the roadmap, not stage 3.

## Working with the tools

- **Edit the data, then run `node tools/build.mjs`.** Commit the data and the generated files together.
- **Changing a selected home also affects `data/image-descriptions.json`.** It stores fingerprints of each design, and its check fails until the entries are updated.
- **Run the static checks together, then the browser checks together.** They do not depend on each other. The Design Lab browser check is the slowest, at close to two minutes.

## Still open

- **Acreage:** [story-of-change.md](story-of-change.md) says the Squamish Nation recovered about 10.5 acres, citing The Walrus. That article could not be opened from here, and other accounts say 11.7. Someone should read it and correct the document if needed. The web page gives no number.
- **Not drawn yet:** shut-off and drain levers for water pipes in the homes, and the lodge's outdoor wood store, generator socket and stove guard.
- **Needs people:** a utility quote for connecting the hamlet, and advice from a fire department and an architect on sleeping in the lodge hall. These only matter if the idea moves towards a real site.
- **Needs testing:** screen readers, low vision, and disabled people taking part as themselves.
