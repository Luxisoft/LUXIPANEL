import { DATATABLE_EVENTS as E } from "./datatable-events";

type Response<T> = { ok: boolean; data?: T; error?: string; meta?: any; [key: string]: any };
const scopedTables=new Set(["cf-dns-table","cf-access-table","hosting-accounts-table","db-rows-table","db-structure-table","db-console-table","expo-builds-table","expo-store-table","expo-env-table","gateway-table","gw-detected-table","webhooks-table","apikeys-table","discovered-table","module-dev-table"]);
export function readTablePageSize(events:Window,tableId:string,defaultSize=10){
  try{const user=events.document.getElementById("messenger-link")?.getAttribute("data-me")||"anonymous",target=events.document.getElementById("sidebar-server-switcher")?.getAttribute("data-current-target-id")||events.sessionStorage.getItem("panel-active-target-scope")||"local";
    const key=scopedTables.has(tableId)?`lxp:prefs:${encodeURIComponent(user)}:${encodeURIComponent(target)}:data-table:${tableId}`:`lxp:data-table:prefs:${tableId}`;
    const size=Number(JSON.parse(events.localStorage.getItem(key)??"{}").pageSize);return [10,20,25,50,100].includes(size)?size:defaultSize;
  }catch{return defaultSize;}
}

type Definition = { tableId: string; events: Window; scope: () => string; reload: () => unknown;
  native?: "page"|"sql"; queryHandled?: boolean; nativeFilters?: Record<string,string>; deduplicate?: boolean;
  field?: string; catalog?: string[]; aliases?: Record<string, string>; values?: (() => Record<string, Record<string, string>>) | Record<string, Record<string, string>>;
  rowKey?: (row: any) => string; };

/** Largest window the API serves in one request. */
const MAX_WINDOW = 200;

/**
 * One reader per table/root. Appends never move the visible page.
 *
 * A read of the same source (scope + key) and query is a REFRESH: it re-reads
 * every loaded row and publishes them once, keeping rows, page and `version`, so
 * the table only patches what changed. A new `query` (filters kept outside the
 * table) returns to page 1 but leaves the previous rows visible until the answer
 * arrives. Only another source discards rows and shows the skeleton.
 */
export function createTablePages(definition: Definition) {
  const { tableId, events, scope, reload, field, aliases = {}, values = {} } = definition;
  let pageSize = readTablePageSize(events,tableId), preferenceScope=scope();
  let epoch = 0, pending = false, append = false, extendingNow = false, queryChanged = false, context = "", queryContext = "";
  let nextOffset = 0, version = 0;
  let rows: any[] = [], total = 0, hasMore = false, error: string | null = null;
  let last: Response<any> | null = null;
  let totals: Record<string,number> = {};
  let nativeColumns:string[]=[];
  let filters: any[] = [], sorting: any[] = [];
  const emit = () => {
    events.dispatchEvent(new CustomEvent(E.SET_LOADING,{detail:{tableId,loading:pending && !last,reset:pending && !last}}));
    return events.dispatchEvent(new CustomEvent(E.SET_PAGINATION, { detail: {
    tableId, window: true, version, serverQuery: true, total, totals, hasMore, loading: pending, error,
  } }));
  };
  const bind = (type: string, handler: (detail: any) => void) => events.addEventListener(type, event => {
    const detail = (event as CustomEvent).detail;
    if (detail?.tableId === tableId) handler(detail);
  });
  bind(E.READY, emit);
  bind(E.LOAD_MORE, detail => {
    if (pending || (!hasMore && !error)) return;
    pageSize = detail.pageSize || pageSize; // Retrying a failed refresh repeats it; it must not skip ahead.
    append = rows.length > 0 && !(error && !extendingNow); void reload();
  });
  bind(E.QUERY, detail => {
    preferenceScope=scope();
    const previous = JSON.stringify([pageSize, filters, sorting]);
    pageSize = detail.pageSize || pageSize;
    const translated = typeof values === "function" ? values() : values;
    filters = (detail.filterDefinitions ?? []).filter((filter: any) => filter.value).map((filter: any) => ({
      ...filter, key: aliases[filter.key] ?? filter.key,
      value: translated[filter.key]?.[filter.value] ?? filter.value,
    }));
    sorting = (detail.sortDefinitions ?? []).map((sort: any) => ({ ...sort, key: aliases[sort.key] ?? sort.key }));
    if (previous === JSON.stringify([pageSize, filters, sorting])) return;
    epoch++; append = false; pending = false; queryChanged = true; if(!definition.queryHandled)void reload();
  });
  events.addEventListener("lxp:module:dispose", () => { epoch++; pending = false; context = ""; });

  return { get rows(){return rows;}, get catalog(){return last?.meta?.tableWindow?.catalog;}, get actor(){return last?.meta?.tableWindow?.actor;}, async read<T>(fetch: (params: Record<string, string>) => Promise<Response<T>>, key = "", query = ""): Promise<Response<T>> {
    if(preferenceScope!==scope()){preferenceScope=scope();pageSize=readTablePageSize(events,tableId);}
    const nextContext = `${scope()}:${key}`;
    const extending = append && nextContext === context;
    const sameSource = nextContext === context && !!last;
    const requeried = queryChanged || query !== queryContext;
    const refreshing = !extending && sameSource && !requeried;
    // A refresh that supersedes an unfinished append must also fetch its rows.
    const target = refreshing ? Math.max(pageSize*2, nextOffset + (pending && extendingNow ? pageSize*2 : 0)) : pageSize*2;
    append = false; context = nextContext; queryChanged = false; queryContext = query; extendingNow = extending;
    const generation = ++epoch;
    if (!extending && !refreshing) version++;
    if (!sameSource) { rows = []; nextOffset = 0; hasMore = false; total = 0; last = null; }
    pending = true; error = null; emit();
    const start = extending ? nextOffset : 0;
    const itemsField = (response: Response<any>) => field && field !== "auto" ? field
      : (field === "auto" ? response.meta?.tableWindow?.field : undefined) ?? (Array.isArray(response.data) ? undefined : ["items","data","records","modules"].find(name=>Array.isArray(response.data?.[name])));
    try {
      const paramsAt = (offset: number, limit: number) => {
      const params: Record<string,string> = definition.native ? {limit:String(limit),page:String(Math.floor(offset/limit)+1),offset:String(offset)}
        : {tableWindow:JSON.stringify({field,catalog:definition.catalog,offset,limit,filters,sorting})};
      if(definition.native && !definition.queryHandled) {
        for(const filter of filters)params[definition.nativeFilters?.[filter.key] ?? filter.key]=filter.value;
        const sort=sorting[0];
        if(sort){params.sortBy=definition.native==="sql" && /^c\d+$/.test(sort.key) ? nativeColumns[Number(sort.key.slice(1))] ?? sort.key : sort.key;params.sortDir=sort.desc ? "desc" : "asc";}
      }
      return params;
      };
      const fetchWindow=async ():Promise<Response<any>>=>{
        // Native pages keep their page size; windows are read in capped batches.
        const step=definition.native==="page" ? pageSize : definition.native==="sql" ? pageSize*2 : MAX_WINDOW;
        const batch:any[]=[];
        let result: Response<any>|undefined;
        while(batch.length<target) {
          const offset=start+batch.length, limit=definition.native ? step : Math.min(step,target-batch.length);
          const response:Response<any>=await fetch(paramsAt(offset,limit));
          if(!response.ok || response.code==="TARGET_SCOPE_CHANGED")return response;
          if(generation!==epoch || nextContext!==`${scope()}:${key}`)return {ok:false,code:"TARGET_SCOPE_CHANGED",status:409};
          const name=itemsField(response), received=name ? response.data?.[name] : response.data;
          if(!Array.isArray(received))throw new Error("Respuesta de tabla inválida");
          const metadata=response.meta?.tableWindow;
          // Compatibility while an older backend is rolling over: slice the snapshot.
          const snapshot=!definition.native && !metadata;
          const chunk=snapshot ? received.slice(offset,start+target) : received;
          batch.push(...chunk);
          const known=response.meta?.total ?? response.data?.total;
          const count=metadata?.total ?? (definition.native ? known ?? (chunk.length<limit ? offset+chunk.length : undefined) : received.length);
          const more=metadata?.hasMore ?? (count===undefined || offset+chunk.length<count);
          result={...response,data:name ? {...response.data,[name]:batch}:batch,
            tableTotals:metadata?.totals,tableCount:count ?? offset+chunk.length+1,tableMore:chunk.length>0 && more};
          if(snapshot || !chunk.length || !more || (definition.native && chunk.length<limit))break;
        }
        return result!;
      };
      let result=await fetchWindow();
      for(let attempt=0;attempt<2 && result.code === "TARGET_SCOPE_CHANGED" && generation===epoch && nextContext===`${scope()}:${key}`;attempt++){
        await new Promise(resolve=>globalThis.setTimeout(resolve,100));
        result=await fetchWindow();
      }
      if (generation !== epoch || nextContext !== `${scope()}:${key}`) return { ok: false, code: "TARGET_SCOPE_CHANGED", status: 409 };
      if (!result.ok) throw new Error(result.error ?? "Error al cargar datos");
      const actualField = itemsField(result);
      const items: any[] = actualField ? (result.data as any)[actualField] : result.data;
      nativeColumns=(result.data as any)?.columns ?? nativeColumns;
      totals={...result.tableTotals};
      for (const [display,raw] of Object.entries(aliases)) if(totals[raw]!==undefined) totals[display]=totals[raw]!;
      const merged = extending ? [...rows] : [];
      const rowKey = definition.rowKey ?? ((row: any) => String(row.id ?? row._id ?? row.code ?? row.name ?? row.address ?? JSON.stringify(row)));
      const known = new Map(merged.map((row, index) => [rowKey(row), index]));
      for (const row of items) {
        const id = rowKey(row), index = definition.deduplicate === false ? undefined : known.get(id);
        if (index === undefined) { known.set(id, merged.length); merged.push(row); } else merged[index] = row;
      }
      nextOffset = start + items.length;
      rows = merged; total = result.tableCount; hasMore = result.tableMore;
      last = { ...result, data: actualField ? { ...result.data, [actualField]: rows } : rows };
      return last;
    } catch (caught) {
      if (generation !== epoch) return { ok: false, code: "TARGET_SCOPE_CHANGED", status: 409 };
      error = caught instanceof Error ? caught.message : String(caught);
      // Keep existing rows and row actions usable after a failed read.
      return last ? { ...last, windowFailed: true } : { ok: false, error };
    } finally {
      if (generation === epoch) { pending = false; emit(); }
    }
  } };
}
