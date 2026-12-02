import { IInputs } from "./generated/ManifestTypes";

// One inspection row, already shaped for display.
export interface IInspectionRow {
    id: string;
    name: string;
    dateText: string;
    resultingHealth: number | null;
}

// A second asset chosen for comparison.
export interface IComparisonAsset {
    id: string;
    name: string;
    serialNumber: string;
    healthIndex: number | null;
}

// What this control may use in this host.
// useWebApi is the maker's switch, read from the Use Web API input property.
// webApi and lookup are true only when that switch is on and the host exposes
// the function. barcode is true only on the mobile client, where Learn says
// getBarcodeValue works.
export interface IHostCapabilities {
    useWebApi: boolean;
    webApi: boolean;
    lookup: boolean;
    barcode: boolean;
}

const LOG = "[AssetHealthGauge.services]";

// Reads values out of Web API records without trusting their shape.
function asString(value: unknown): string {
    return typeof value === "string" ? value : "";
}

function asNumberOrNull(value: unknown): number | null {
    return typeof value === "number" ? value : null;
}

function stripBraces(id: string): string {
    return id.replace(/[{}]/g, "");
}

// The switch is a TwoOptions property, so it arrives as a boolean. The string
// forms are accepted as well, because the harness stores its inputs as text.
// Anything that is not an explicit "off" counts as on: the manifest default is
// true in model-driven apps, and a host that forgets to send the property gets
// the same answer as one that sends the default.
function readSwitch(value: unknown): boolean {
    if (typeof value === "boolean") {
        return value;
    }
    if (typeof value === "string") {
        return value.trim().toUpperCase() !== "FALSE";
    }
    return true;
}

export class PlatformServices {
    private context: ComponentFramework.Context<IInputs>;

    constructor(context: ComponentFramework.Context<IInputs>) {
        this.context = context;
    }

    // The platform hands a fresh context to every updateView. Keep the latest one.
    public update(context: ComponentFramework.Context<IInputs>): void {
        this.context = context;
    }

    // Learn marks uses-feature as a model-driven element, so required="false"
    // nulls a missing feature there and nowhere else. Canvas apps hand back
    // functions that throw "Method not implemented", so typeof is not
    // availability. The maker's switch carries what the control cannot find out.
    public getCapabilities(): IHostCapabilities {
        const c = this.context;
        const useWebApi = readSwitch(c.parameters.useWebApi?.raw);
        const webApi = useWebApi && typeof c.webAPI?.retrieveMultipleRecords === "function";
        const lookup = useWebApi && typeof c.utils?.lookupObjects === "function";
        const barcode = typeof c.device?.getBarcodeValue === "function" && this.clientName() === "Mobile";
        return { useWebApi, webApi, lookup, barcode };
    }

    // Learn: getClient returns Web, Outlook or Mobile in both model-driven and canvas apps.
    private clientName(): string {
        try {
            return this.context.client.getClient();
        } catch {
            return "";
        }
    }

    // context.webAPI.retrieveMultipleRecords: the five most recent inspections for one asset.
    public async loadInspections(assetId: string): Promise<IInspectionRow[]> {
        const id = stripBraces(assetId);
        const query =
            "?$select=hel_name,hel_inspectiondate,hel_resultinghealthindex" +
            `&$filter=_hel_asset_value eq ${id}` +
            "&$orderby=hel_inspectiondate desc&$top=5";
        console.log(`${LOG} retrieveMultipleRecords`, { entity: "hel_inspection", query });

        const response = await this.context.webAPI.retrieveMultipleRecords("hel_inspection", query);
        const rows: IInspectionRow[] = response.entities.map((entity) => {
            const record: Record<string, unknown> = entity;
            const rawDate = asString(record.hel_inspectiondate);
            return {
                id: asString(record.hel_inspectionid),
                name: asString(record.hel_name),
                dateText: rawDate === "" ? "" : this.context.formatting.formatDateShort(new Date(rawDate)),
                resultingHealth: asNumberOrNull(record.hel_resultinghealthindex)
            };
        });
        console.log(`${LOG} inspections loaded`, { count: rows.length });
        return rows;
    }

    // context.utils.lookupObjects then context.webAPI.retrieveRecord: pick another asset and read it.
    public async pickComparisonAsset(): Promise<IComparisonAsset | null> {
        console.log(`${LOG} lookupObjects`, { entityTypes: ["hel_asset"] });
        const chosen = await this.context.utils.lookupObjects({
            entityTypes: ["hel_asset"],
            allowMultiSelect: false
        });
        if (chosen.length === 0) {
            console.log(`${LOG} lookup cancelled`);
            return null;
        }
        const id = stripBraces(chosen[0].id);
        console.log(`${LOG} retrieveRecord`, { entity: "hel_asset", id });
        const record: Record<string, unknown> = await this.context.webAPI.retrieveRecord(
            "hel_asset",
            id,
            "?$select=hel_name,hel_serialnumber,hel_healthindex"
        );
        return {
            id: id,
            name: asString(record.hel_name),
            serialNumber: asString(record.hel_serialnumber),
            healthIndex: asNumberOrNull(record.hel_healthindex)
        };
    }

    // context.device.getBarcodeValue: only the mobile app can fulfil this.
    public async scanBarcode(): Promise<string> {
        console.log(`${LOG} getBarcodeValue`);
        const value = await this.context.device.getBarcodeValue();
        console.log(`${LOG} barcode scanned`, { value });
        return value;
    }
}
