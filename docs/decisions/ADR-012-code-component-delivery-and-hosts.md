# ADR-012: Code component delivery, hosting and host behaviour

Status: Accepted
Date: 2026-12-01
Module: M4

## Context

Module 4 built two Power Apps component framework code components in
HELIOSExperience: C2 AssetHealthGauge, a field control on the Grid Asset main
form, and C1 HeliosNetworkHeatmap, a dataset control on the Substations by
Region view. Both are React virtual controls using the platform libraries.
Both were also consumed by a throwaway canvas app so that every host could be
measured. Specification Section 4.2 requires placement and delivery decisions
to be recorded with the alternatives rejected. ADR-010 predicted that forms
and views hosting code components would record solution dependencies on them;
this ADR records what that turned out to mean for HELIOSCore.

Evidence is in evidence\screenshots\M4, files 01 to 57, referenced by number.

## Decisions

1. Two delivery routes, both kept, each with a job.
   pac pcf push --solution-unique-name HELIOSExperience is the inner loop. It
   builds and imports a temporary wrapper solution, PowerAppsToolsTemp_hel,
   adds the control to HELIOSExperience and publishes (files 11, 33). The
   wrapper is temporary; at module close no wrapper solution existed in DEV
   (55), so the CLI had removed it once the control was in HELIOSExperience,
   and both controls remained (56).
   The cdsproj is the package route and the one Module 11 automates:
   pac solution add-reference for each pcfproj, dotnet build -c Release
   --no-incremental, inspect the zip, pac solution import --path
   --publish-changes --force-overwrite, re-export (44 to 47, 53).

2. The cdsproj packs the unpacked folder. SolutionRootPath points at
   solutions\HELIOSExperience, the ADR-000 source of truth, so the package is
   the export plus the referenced controls, and nothing else has to be copied
   by hand. The order of operations is fixed: export first, build from the
   export, import the build, export again. The first export is what makes
   --force-overwrite safe; built from a stale folder the import would have put
   old views and forms back over DEV.

3. Production builds are explicit and non-incremental. PcfBuildMode is set
   to production in both pcfproj files, and package builds run with
   --no-incremental. The first Release build packaged development bundles
   (37,424 and 39,047 bytes, with source maps) because MSBuild judged the
   out\controls output from an earlier npm run build up to date and skipped
   the pcf build entirely; the log had no [build] lines (50). Production
   bundles are 14,201 and 14,461 bytes (45, 53). Learn's table says pac pcf
   push defaults to a development build unless PcfBuildMode is set; the
   1.52.1 targets default PcfBuildMode to production when it is empty (50,
   line 35). The documented default is stale for this package version.

4. Versions. Every redeploy advances the manifest PATCH with
   pac pcf version --strategy manifest. The solution version is set in
   Dataverse with pac solution online-version before the export that will
   carry it; Module 4 set 1.1.0.0. Closing versions: AssetHealthGauge 1.0.3,
   HeliosNetworkHeatmap 1.0.2 (47, 53, 56).

5. Hosting and where the configuration lives. C2 is on the Health Index
   column of the Grid Asset main form; the configuration is in the form XML.
   C1 is on the Substations by Region view, configured through the classic
   solution explorer; the configuration is in the view's SavedQuery XML and
   nowhere else (38). It travels with the view, not with the form or the app.

6. Host capabilities come from configuration, not detection. Learn marks the
   feature-usage and uses-feature elements as model-driven only, so
   required="false" nulls a missing feature there and nowhere else. Canvas
   hands back functions that throw "Method not implemented", and the canvas
   runtime raises its own notification bar before the control's catch runs
   (Stage 12 screenshot, 48). No documented API identifies the host. So C2 has
   a Use Web API input (useWebApi, TwoOptions) with default-value="true",
   which Learn documents as model-driven only, and pfx-default-value="false",
   which Learn documents as canvas only and as taking precedence. Web API and
   lookupObjects are model-driven only on Learn; getBarcodeValue is mobile
   client only, so the scan button is enabled only when
   context.client.getClient() returns Mobile. Failures of any shape are
   turned into text by describeError.

7. The switch is read defensively: anything that is not an explicit off is
   on. Observed: Studio applied the pfx default, false, without the maker
   touching it (48). The model-driven form, configured before the property
   existed, passed null rather than the manifest default (49, updateView
   expanded). A control that read raw === true would have lost inspection
   history on every existing form the moment 1.0.2 landed.

8. Object output with a schema. C1 publishes SelectedSubstation as an Object
   output and implements getOutputSchema, with a hidden input and
   property-dependency required-for="schema". Canvas calls getOutputSchema
   before init and reads the typed record; model-driven apps and the harness
   never call it (40, 41). getOutputSchema is not in the 1.3.18 typings, so it
   is an extra public method, not async, because the template ESLint rejects
   async without await.

9. Theming and libraries. Both controls read context.fluentDesignLanguage
   on every updateView and fall back to webLightTheme inside their own
   FluentProvider when it is absent. React 16.14.0 and Fluent 9.46.2 are
   declared as platform libraries; the runtime loaded Fluent 9.68.0.
   Model-driven web and canvas with modern controls provide the theme; the
   harness and Power Apps mobile do not (20, 36, 40).

10. Selection state lives twice on purpose. The control class holds it for
    getOutputs and the host; the React component holds a copy so a click
    redraws at once, because a host is not obliged to call updateView after
    notifyOutputChanged. Whenever updateView runs, the prop wins.

11. Dependencies, and the HELIOSCore decision. Dataverse recorded the
    Substations by Region view (type 26) and the harness app (type 300) as
    dependents of C1, and the Grid Asset main form (type 60) and the harness
    app as dependents of C2 (51, 52); after the harness app was deleted only
    the view remained on C1 (54). ADR-010 held for HELIOSExperience.
    It did not hold for HELIOSCore. Core's thirteen hel_ tables are root
    components with behavior 0, so Core's export carries every subcomponent
    of those tables, including the view and the form that now host controls
    living in HELIOSExperience (43). Core's Solution.xml lists both controls
    under MissingDependencies with solution="Active" (lines 129 and 133).
    A managed import of HELIOSCore into a clean environment fails until
    HELIOSExperience is present, and HELIOSExperience cannot go first. The
    chain is reversed exactly as ADR-010 warned, through a route ADR-010 did
    not cover.
    Decision: before the first managed deployment in Module 11, convert the
    thirteen Core tables from behavior 0 to behavior 1 (table metadata without
    subcomponents) and add their columns, relationships, alternate keys and
    choices as explicit components, leaving forms and views to
    HELIOSExperience. Scripted with RemoveSolutionComponent and
    AddSolutionComponent, or pac solution add-solution-component, so the
    change is repeatable. Verification: Core's export has no Required
    type="66" entries, its RootComponent type="1" entries read behavior="1",
    and no SavedQueries or FormXml for the Substation view or Grid Asset form
    remain under Core's Entities. DEV is unaffected until then because every
    component already exists there.

12. Retirements. The HELIOS PCF Harness app was deleted at module close
    (54, 57). No pac pcf push wrapper solution remained to delete (55, 56).
    The HM- substations seeded for the heatmap stay until the data seeder of
    a later module; the seed script's -Remove switch retires them.

## Alternatives rejected

- Code components in HELIOSCore so the Core export would be self-contained.
  Rejected again, as in ADR-010: a code component is an experience-layer
  artifact, and it would only move the reversal to the next experience
  component Core's tables pull in.
- Importing HELIOSExperience before HELIOSCore. Impossible; Experience's
  table shells depend on Core's tables.
- One combined solution for Core and Experience. Rejected; segmentation is a
  graded objective and the whole reason the chain exists.
- Keeping Core's tables at behavior 0 and accepting dual membership.
  Rejected; it works only in DEV, where everything already exists.
- Detecting the host at runtime (allocatedHeight, userName, the shape of a
  thrown error). Rejected; none is documented as a host signal and all were
  seen to vary within one host.
- uses-feature required="true" for the Web API. Rejected for C2 because its
  gauge, bands and serial check work in every host; required="true" is the
  right answer only for a control that is nothing without the feature.
- Copying built bundles into the unpacked Controls folder by hand before
  packing, which Learn describes for mixed solutions. Rejected; the cdsproj
  with SolutionRootPath on the unpacked folder does the same with one
  command and an inspectable zip.

## Observations by host

Observed during Module 4. A dash means not measured in that host.

| Reading | Test harness (pcf-start 1.51.1) | Model-driven web | Model-driven mobile | Canvas, Studio with modern controls |
| --- | --- | --- | --- | --- |
| getOutputSchema | never called | never called | - | called before init |
| Dataset column match | alias, with name equal to alias | alias, name is the logical name | - | alias, name is the logical name, order -1 |
| updatedProperties on first load | empty array | substations, parameters, dataset for C1; orgSettings on later C2 updates | - | - |
| Records readable in init | yes, CSV | 50, the host had fetched page 1 | - | - |
| totalResultCount | CSV row count | 60 | - | 60, although Learn says canvas does not return it |
| Paging and sorting calls | logged only, sorting undefined | work; loadNextPage accumulates, loadExactPage moves | - | work |
| openDatasetItem | logged | opens the record | - | raises OnSelect |
| fluentDesignLanguage | absent | provided | absent, fallback used | provided |
| userSettings.userName | harness value | the user's name | - | empty |
| typeof webAPI, lookupObjects, getBarcodeValue | true, true, false | true, true, false | barcode true | true, true, true |
| retrieveMultipleRecords | throws "not yet supported" | works | - | throws "Method not implemented" and the host shows a red bar |
| getBarcodeValue | not a function | not a function | scans, Match recorded | function that fails with a plain object on the web client |
| getFormattedValue on a number | 14,642 | 14,642 | - | 14642 |
| allocatedHeight | the harness input | -1 | - | the maker's height |
| TwoOptions input with both defaults | True/False dropdown, default true | null on a form configured before the property existed | - | false from pfx-default-value |
| uses-feature | - | honoured | - | ignored |
| Console source links on a production bundle | - | bundle.js:2 | - | - |

Harness specifics worth remembering: Data Inputs persist in localStorage keyed
by control name, so old values reappear; CSV loads through PapaParse; Object
outputs display as [object Object]; the paging methods log "Invoked method X
on Paging interface" and setPageSize is mislabelled as loadNextPage; npm start
without watch does not rebuild.

## Consequences

- The src\pcf folders are the source. Everything under
  solutions\HELIOSExperience\Controls is export output, including bundle.js,
  and is never edited.
- Every change to a control that must reach a host needs a PATCH bump; a
  canvas app also needs the maker to accept the Update prompt, save and
  publish. A model-driven app invalidates its cache by version.
- Package builds are dotnet build -c Release --no-incremental, with the zip
  inspected before import. A development bundle in a package is a build
  mistake, not a Dataverse one.
- C2's Use Web API switch must be set off in any canvas app and left on in
  model-driven forms; a custom page sets it on and tolerates Method not
  implemented in Studio, which Learn documents for custom pages.
- Module 11 inherits the HELIOSCore table conversion as a prerequisite to the
  first managed deployment, with the verification in decision 11.
- Re-exports after an import with --force-overwrite produce churn in canvas
  app file names and workflow XAML. Review the diff; do not fear it.
  