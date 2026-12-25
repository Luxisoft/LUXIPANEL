import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({ api: vi.fn(), cron: vi.fn(), job: vi.fn() }));
vi.mock('react-native', () => ({ View:'View', Text:'Text', Pressable:'Pressable', ScrollView:'ScrollView', FlatList:'FlatList', ActivityIndicator:'ActivityIndicator', Platform:{OS:'android'}, StyleSheet:{create:(v:unknown)=>v} }));
vi.mock('react-native-gesture-handler', () => ({ ScrollView:'ScrollView' }));
vi.mock('react-native-svg', () => ({default:'svg',Path:'path'}));
vi.mock('expo-clipboard',()=>({}));
vi.mock('../../hooks/useTheme',()=>({useTheme:()=>({theme:'dark'})}));
vi.mock('../../theme/colors',()=>({getThemeTokens:()=>({danger:'red'}),withAlpha:()=>''}));
vi.mock('../../lib/session-state',()=>({loadSessionState:()=>({language:'es'})}));
vi.mock('../../lib/use-live-module-data',()=>({useLiveModuleData:()=>{}}));
vi.mock('../main/native-module-visibility',()=>({useNativeModuleVisible:()=>true}));
vi.mock('../../components/server/module-settings-pages',()=>({useRegisterModuleSettingsPage:()=>{}}));
vi.mock('../../components/server/ModuleLoading',()=>({ModuleLoading:'loading'}));
vi.mock('../../components/ui/ModuleSettingsDrawer',()=>({ModuleSettingsDrawer:({children,footer,...p}:any)=>React.createElement('drawer',p,children,footer)}));
vi.mock('../../components/ui/PanelText',()=>({PanelText:'Text'}));
vi.mock('../../components/ui/Input',()=>({Input:'input'}));
vi.mock('../../components/ui/Button',()=>({Button:'button'}));
vi.mock('../../components/ui/Select',()=>({Select:'select'}));
vi.mock('../../components/ui/Modal',()=>({Modal:'modal'}));
vi.mock('../../components/ui/ConfirmationModal',()=>({ConfirmationModal:'confirm'}));
vi.mock('../../features/app/Ti',()=>({Ti:'icon'}));
vi.mock('../../features/app/tabler-icons',()=>Object.fromEntries(['TablerCheck','TablerPlus','TablerTrash','TablerFile','TablerChevronLeft','TablerChevronRight','TablerRefresh'].map(k=>[k,'icon'])));
vi.mock('../../components/ui/Toast',()=>({Toast:'toast'}));
vi.mock('../../components/server/ScheduleBuilder',()=>({ScheduleBuilder:'schedule'}));
vi.mock('../../components/server/FolderPicker',()=>({FolderPicker:'folders'}));
// Reads answer at once; `cron` receives only the writes.
vi.mock('../../api/serverApi',()=>({callServerApi:(...args:any[])=>(args[2]==='GET'?io.api:io.cron)(...args),getDirect:()=>null,unwrap:(r:any)=>r.data?.data??r.data,withFreshGateway:(f:any)=>f(),withJob:io.job}));
import {JobDrawer} from './cron/JobDrawer';
import {AgentDrawer} from './cron/AgentDrawer';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
let tree:ReactTestRenderer;
beforeEach(()=>{ for(const fn of Object.values(io))fn.mockReset().mockResolvedValue({ok:true,data:[]});io.job.mockResolvedValue(null); });
afterEach(async()=>{if(tree)await act(async()=>tree.unmount());});
const lists={agents:[],projects:[],presets:{categories:[],tags:[],rules:[]}};
const entries:any[]=[
 ['cron create',JobDrawer,{user:'root',draft:{mode:'create'}},{Nombre:'Draft',Comando:'echo fixture'},['POST','/api/cron/jobs',{schedule:'0 1 * * *',command:'echo fixture',comment:'Draft',user:'root'}]],
 ['cron edit',JobDrawer,{user:'',draft:{mode:'edit',row:{id:'job-1',schedule:'0 1 * * *',command:'echo fixture',enabled:false}}},{},['PUT','/api/cron/jobs/job-1',{schedule:'0 1 * * *',command:'echo fixture',comment:''}]],
 ['cron agent',AgentDrawer,{draft:{mode:'create'},...lists},{Nombre:'Draft',Instrucciones:'Fixture prompt'},['POST','/api/cron/ai-jobs',expect.objectContaining({name:'Draft',schedule:'0 1 * * *',prompt:'Fixture prompt'})]]
];
it.each(entries)('%s keeps its draft on denied save, suppresses duplicate presses, and permits retry',async(_label,Component,props,values,request)=>{
 const transport=io.cron;
 const saved=vi.fn(),closed=vi.fn(),behindError=vi.fn();
 await act(async()=>{tree=create(<Component panelId="box" token="token" accountId="7" onClose={closed} onSaved={saved} onDone={saved} onAssigned={saved} onSent={saved} onError={behindError} {...props}/>);});
 for(const [label,value] of Object.entries(values))await act(async()=>tree.root.findAllByType('input' as any).find(n=>n.props.accessibilityLabel===label)!.props.onChangeText(value));
 await act(async()=>tree.root.findByType('schedule' as any).props.onChange('0 1 * * *'));
 const draft=tree.root.findAllByType('input' as any).map(n=>n.props.value);
 const submit=()=>tree.root.findAllByType('button' as any).filter(n=>n.props.loading!==undefined).at(-1)!;
 expect(submit().props.disabled).not.toBe(true);
 let finish!:(r:unknown)=>void;transport.mockClear().mockImplementationOnce(()=>new Promise(r=>{finish=r}));
 await act(async()=>{submit().props.onPress();submit().props.onPress();tree.root.findByType('drawer' as any).props.onClose();});
 expect(transport).toHaveBeenCalledOnce();expect(closed).not.toHaveBeenCalled();
 await act(async()=>finish({ok:false,status:403,error:'Permiso denegado de prueba'}));
 expect(saved).not.toHaveBeenCalled();expect(behindError).not.toHaveBeenCalled();
 expect(tree.root.findAllByType('Text' as any).flatMap(n=>n.children.filter(c=>typeof c==='string')).join(' ')).toContain('No tienes permiso para realizar esta operación.');expect(submit().props.loading).toBe(false);
 expect(tree.root.findAllByType('input' as any).map(n=>n.props.value)).toEqual(draft);
 await act(async()=>submit().props.onPress());expect(transport).toHaveBeenCalledTimes(2);expect(saved).toHaveBeenCalledOnce();
 expect(transport.mock.calls[1]).toEqual(['box','token',...request]);
});
