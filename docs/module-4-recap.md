# Module 4 recap: code components

Status: Complete with two deferrals.

## The twelve ideas

1. A code component is a manifest plus a bundle. The manifest is the contract:
   properties, datasets, resources, platform libraries, feature usage. The
   host reads the manifest to configure the control, and the build generates
   ManifestTypes.d.ts from it, so a property that is not in the manifest does
   not exist to the code. A new bundle reaches a host only through a new
   manifest version.

2. The lifecycle. init runs once: keep notifyOutputChanged, call
   trackContainerResize, read nothing from a dataset. updateView runs on every
   change the host notices and, for a virtual control, returns the React
   element. getOutputs is pulled by the host after the control calls
   notifyOutputChanged; the control never pushes values. destroy releases.
   getOutputSchema is called before init, by canvas only, for Object outputs.

3. Standard versus virtual. A standard control gets a container in init,
   renders its own DOM and returns nothing from updateView. A virtual control
   declares control-type="virtual", implements ReactControl, returns a
   ReactElement from updateView and shares the platform's React and Fluent
   through platform-library elements instead of bundling them.

4. Properties. bound properties read and write a column; input properties
   are configured by the maker; output properties flow back through
   getOutputs. Type groups let one bound property accept several column types.
   default-value applies in model-driven apps, pfx-default-value in canvas and
   wins there, so a manifest can carry a different default per host. An Object
   output needs getOutputSchema and a property-dependency so canvas can type
   it.

5. The dataset API. columns carry name, alias, displayName and dataType; a
   property-set appears as the alias. records is a map keyed by id and
   sortedRecordIds is the order. getValue is raw, getFormattedValue is text.
   paging has totalResultCount (-1 when uncounted), pageSize, first and last
   page numbers, hasNextPage and hasPreviousPage, setPageSize (applies on the
   next fetch, so refresh), loadExactPage (moves), loadNextPage (accumulates)
   and reset. Sorting is an assignment to sorting followed by refresh.
   setSelectedRecordIds tells the host; openDatasetItem takes the record's own
   EntityReference and lets the host decide what open means.

6. Hosts differ, and the manifest is the only portable guard. Web API and
   lookupObjects exist in model-driven apps; getBarcodeValue on the mobile
   client; feature-usage is honoured by model-driven apps only. Canvas hands
   back functions that throw and raises its own error bar. The answer is a
   maker-facing switch with per-host defaults, a documented client check for
   the scanner, and errors turned into text whatever their shape.

7. Theming. context.fluentDesignLanguage carries the host theme in
   model-driven web and in canvas with modern controls, and is absent in the
   harness and on mobile. Read it on every updateView, never cache it, and
   wrap the picture in your own FluentProvider with a fallback theme.

8. Layout. allocatedWidth and allocatedHeight are what the host grants.
   -1 means no limit, so the control grows; a positive height is a box, so
   the header and buttons stay and only the tile area scrolls. The harness
   sends strings; convert.

9. Delivery. pac pcf push is the inner loop and uses a temporary wrapper
   solution that it removes again. The package route is pac solution
   add-reference, dotnet build -c Release --no-incremental, inspect the zip,
   pac solution import with --publish-changes and --force-overwrite, then
   re-export. Export before you build so the package is a superset of the
   environment. Incremental MSBuild will package a stale development bundle
   without a word.

10. Where configuration lives, and what depends on what. A field control's
    configuration is in the form XML; a view control's is in the SavedQuery
    XML, set through the classic solution explorer. Dataverse records the
    form (60), the view (26) and any canvas app containing the control (300)
    as dependents of the control (66). A table added with behavior 0 pulls
    every one of those into its own solution's export, which is how
    HELIOSCore came to require HELIOSExperience.

11. The harness. It fakes a host: CSV data through PapaParse, inputs
    persisted in localStorage, paging and sorting logged rather than done,
    Object outputs shown as [object Object]. It proves the control draws and
    reacts; it proves nothing about a real host.

12. Observe, do not predict. init saw 50 records where Learn says none; the
    form passed null where the manifest said true; Release built development
    code; canvas returned a total Learn says it does not. Every one was caught
    by a console line or a byte count in a file, which is why the logging is
    flat and the evidence is text.

## Delivered

Two code components in HELIOSExperience 1.1.0.0, consumed in the HELIOS
Operations Hub model-driven app and measured in a throwaway canvas app.

| Artifact | Where | Version or id |
| --- | --- | --- |
| C2 AssetHealthGauge source | src\pcf\AssetHealthGauge (pcfproj, ControlManifest.Input.xml, index.ts, HealthGauge.tsx, PlatformServices.ts, strings\AssetHealthGauge.1033.resx) | manifest 1.0.3 |
| C1 HeliosNetworkHeatmap source | src\pcf\HeliosNetworkHeatmap (pcfproj, ControlManifest.Input.xml, index.ts, Heatmap.tsx, DatasetReader.ts, SelectedSubstation.ts, strings\HeliosNetworkHeatmap.1033.resx, harness-data\substations.csv) | manifest 1.0.2 |
| Solution project | src\cdsproj\HELIOSExperience\HELIOSExperience.cdsproj, SolutionRootPath on solutions\HELIOSExperience, SolutionPackageType Both, two ProjectReferences | |
| Scripts | scripts\export-harness-csv.ps1, scripts\seed-heatmap-substations.ps1 | |
| VS Code settings | .vscode\settings.json pins the workspace TypeScript | |
| Dataverse custom control | hel_Helios.AssetHealthGauge | 1.0.3, 71f4de38-0802-4190-858c-8eaf8d3233b5 |
| Dataverse custom control | hel_Helios.HeliosNetworkHeatmap | 1.0.2, 9a14f084-400d-4cc8-8130-9f6612ff7ca3 |
| Form configuration | Grid Asset main form, Health Index column hosts C2 | form 9aad493e-4bb0-f111-aaac-002248c75f1e |
| View configuration | Substations by Region hosts C1 | view 785bf7de-4eac-f111-aaac-002248c75f1e |
| Seed data | 57 HM- substations, kept for the heatmap | retire with seed-heatmap-substations.ps1 -Remove |
| Unpacked export | solutions\HELIOSExperience including Controls\hel_Helios.* | 1.1.0.0 |
| Documents | docs\decisions\ADR-012-code-component-delivery-and-hosts.md, this recap | |
| Evidence | evidence\screenshots\M4\01 to 57 | |

Retired at close: HELIOS PCF Harness canvas app. The pac pcf push wrapper
solution had already gone.

## Commands

Export and unpack HELIOSExperience:

    pac auth select --name HELIOS-DEV-SPN
    pac solution export --name HELIOSExperience --path .\artifacts\HELIOSExperience.zip --overwrite
    pac solution export --name HELIOSExperience --path .\artifacts\HELIOSExperience_managed.zip --managed --overwrite
    pac solution unpack --zipfile .\artifacts\HELIOSExperience.zip --folder .\solutions\HELIOSExperience --packagetype Both --allowWrite --allowDelete --clobber

All five solutions: .\scripts\export-all.ps1

Package and deploy from source:

    Set-Location src\cdsproj\HELIOSExperience
    dotnet build -c Release --no-incremental
    pac auth select --name HELIOS-DEV
    pac solution import --path .\bin\Release\HELIOSExperience.zip --publish-changes --force-overwrite --async

Inner loop for one control, from its pcfproj folder:

    pac pcf version --strategy manifest
    pac pcf push --solution-unique-name HELIOSExperience

## Commits

| Commit | Message |
| --- | --- |
| 609e21f | M4 HELIOSExperience: add cdsproj solution project over existing unpacked source |
| a2386b9 | M4 AssetHealthGauge: scaffold React field control with pac pcf init |
| 0472014 | M4 AssetHealthGauge: hand-edited manifest with bound, input and output properties, feature usage and resx |
| b573aef | M4 AssetHealthGauge: gauge component with traced lifecycle, formatting, userSettings and theme tokens |
| 3068658 | M4 AssetHealthGauge: Web API inspections, lookupObjects comparison, barcode scan with typed fallback, capability checks |
| 0d6a173 | M4 AssetHealthGauge 1.0.1: Fluent 9.46.2, own FluentProvider fallback for unthemed hosts, inline SVG fills, deployed and verified on web and mobile |
| bc7f1e8 | M4 HeliosNetworkHeatmap: scaffold React dataset control; add heatmap substation seed script |
| c6be4ae | M4 HeliosNetworkHeatmap: hand-edited manifest with dataset, property-sets, page size input, Object output with schema dependency, resx |
| 03aed83 | M4 HeliosNetworkHeatmap: dataset reader, heat tiles, paging calls through updateView, harness CSV export script |
| 429f5c5 | M4 HeliosNetworkHeatmap: selection with Object output and schema, openDatasetItem, sorting through refresh, host theme with fallback, boxed height layout |
| d28091e | M4 HeliosNetworkHeatmap: selection kept in component state, pushed 1.0.0 to DEV, configured on Substations by Region, verified paging, sorting, selection and open on 60 rows |
| 2b33f09 | M4: canvas harness app consumes both controls, Object output read through its schema, canvas capability readings |
| d4a34f5 | M4 export: all five solutions re-exported and unpacked |
| 0440cff | M4 close: C2 1.0.3 and C1 1.0.2 referenced from the cdsproj; PcfBuildMode production; Release package inspected and imported; dependency evidence |
| Stage 14 | M4 close: harness app deleted and re-export; docs: ADR-012 and this recap |

## Coverage matrix rows satisfied

| Domain | Objective | Evidence |
| --- | --- | --- |
| Extend the user experience | Demonstrate the use of the different lifecycle events | 08, 10, 14, 36, 49 |
| Extend the user experience | Configure a code component manifest | 05, 06, 24, 25, both ControlManifest.Input.xml |
| Extend the user experience | Implement component interfaces | ReactControl in both index.ts, getOutputSchema, 40 |
| Extend the user experience | Package, deploy, and consume a component | 11, 33, 44 to 47, 51, 52, 53 |
| Extend the user experience | Configure and use Device, Utility, and Web API features in component logic | 14, 16, 48, 49, PlatformServices.ts |
| Create a technical design | Design Power Apps reusable components (code component part) | ADR-012 |
| Build Power Platform solutions | Manage solution dependencies (contributes) | 43, 51, 52, 54, Core Solution.xml, ADR-012 decision 11 |

## Deferred

| Item | To | Reason |
| --- | --- | --- |
| Convert HELIOSCore tables to behavior 1 with explicit subcomponents | M11 | Core's export requires both controls; must be fixed before the first managed deployment. ADR-012 decision 11 |
| Retire the HM- substations | Data seeding module | The heatmap view needs rows until real data exists |

## Self-test

1. Which lifecycle method must not read a dataset's records, and what did
   HELIOS observe there?
   init. Learn says dataset values are not initialised in init. The
   model-driven host had in fact fetched page 1, 50 records, before init;
   the rule stands because nothing guarantees it, so reads happen in
   updateView and init only logs.

2. What distinguishes a virtual control from a standard one?
   control-type="virtual", the ReactControl interface, init without a
   container, updateView returning a ReactElement, and React plus Fluent
   taken from the platform through platform-library elements instead of
   being bundled.

3. A maker binds a view column to a property-set. How does the control find
   the column in each host?
   columns[].alias equals the property-set name in every host; name is the
   logical name in model-driven and canvas, and equals the alias in the
   harness. Resolve by alias, then by name, then assume.

4. What does uses-feature required="false" do, and where?
   In model-driven apps the host nulls the feature when it is unavailable, so
   the control can check for it. The element is model-driven only; canvas
   ignores it and exposes functions that throw, so typeof is not
   availability there.

5. How does a canvas app learn the shape of an Object output?
   The host calls getOutputSchema before init and expects a draft-04 subset
   schema keyed by the output name; the manifest needs a property-dependency
   with required-for="schema" from an input to the output. Model-driven apps
   never call it.

6. What makes an updated bundle reach users in each app type?
   A manifest version bump plus publish. A model-driven app invalidates its
   cached bundle by version. A canvas app keeps its copy until the maker
   reopens it in Studio, accepts the Update prompt, saves and publishes.

7. Why did the first Release build package development bundles, and what
   prevents it?
   The pcf build target had Inputs older than the out\controls output from an
   earlier npm run build, so MSBuild skipped it and packaged the stale
   development bundle. dotnet build -c Release --no-incremental runs the
   Rebuild target, which calls npm run rebuild in production mode;
   PcfBuildMode production in the pcfproj makes the mode explicit; the zip
   inspection catches it either way.

8. Why does HELIOSCore's export now require the two controls, and what fixes
   it?
   Core's tables are root components with behavior 0, which pulls every
   subcomponent, including the Substation view and Grid Asset form that host
   controls living in HELIOSExperience; Core's Solution.xml lists both as
   Required type 66. Convert the tables to behavior 1 with their columns,
   relationships, keys and choices added explicitly, leaving forms and views
   to Experience, before the first managed deployment.
   