# Power BI Gantt Chart Visual

A custom Power BI visual that renders tasks on a horizontal time axis, with
optional progress overlays, category-based coloring, and tooltips.

## Data fields

| Role | Required | Description |
| --- | --- | --- |
| Task | yes | Task name / label for each row |
| Start Date | yes | Task start (date or datetime) |
| End Date | yes | Task end (date or datetime) |
| Category | no | Optional grouping used to color bars |
| % Complete | no | Progress value, accepts either `0–1` or `0–100` |

## Formatting options

- **Task bars** — default bar color, progress overlay color, bar height, and
  toggle for showing the progress overlay.
- **Axis** — font size/color and grid color.
- **Tooltip** — enable/disable hover tooltip.

## Develop

```bash
cd powerbi-gantt
npm install
npm start        # launches pbiviz dev server on https://localhost:8080
npm run package  # produces a .pbiviz file in dist/
```

You need the Power BI Visuals Tools (`pbiviz`) CLI and an SSL cert registered
with Power BI Service — see the
[Microsoft docs](https://learn.microsoft.com/power-bi/developer/visuals/environment-setup).

## Project layout

```
powerbi-gantt/
├── assets/icon.png          # Visual icon
├── capabilities.json        # Data roles, mappings, formatting objects
├── pbiviz.json              # Visual metadata
├── package.json
├── src/
│   ├── dataConverter.ts     # DataView -> GanttTask[]
│   ├── settings.ts          # Formatting-pane parsing
│   └── visual.ts            # IVisual implementation (D3 rendering)
├── style/visual.less
└── tsconfig.json
```

## Notes

- Bars are colored by **Category** when present, otherwise by the default
  bar color from the formatting pane. Categories map deterministically to a
  10-color palette.
- Progress values above `1` are treated as percentages (`0–100`) and rescaled.
- Rows where Start Date > End Date collapse to a zero-width slot pinned at
  Start Date to avoid inverted bars.
