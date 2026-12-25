// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 LUXISOFT
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const io = vi.hoisted(() => ({ api: vi.fn(), job: vi.fn() }));
vi.mock('react-native', () => ({ View:'View', Text:'Text', Pressable:'Pressable', ScrollView:'ScrollView', FlatList:'FlatList', ActivityIndicator:'ActivityIndicator', Platform:{OS:'android'}, StyleSheet:{create:(v:unknown)=>v} }));
vi.mock('react-native-gesture-handler', () => ({ ScrollView:'ScrollView' }));
vi.mock('react-native-svg', () => ({default:'svg',Path:'path'}));
vi.mock('expo-clipboard',()=>({}));
vi.mock('../../../components/server/FolderPicker',()=>({FolderPicker:'picker'}));vi.mock('../../../components/ui/Toast',()=>({Toast:'toast'}));vi.mock('../../../components/ui/ModuleUi',()=>({moduleSection:{}}));
vi.mock('expo-file-system',()=>({}));vi.mock('expo-file-system/legacy',()=>({}));vi.mock('expo-sharing',()=>({}));
vi.mock('../../../features/assistant/ask-assistant',()=>({}));
vi.mock('../../../hooks/useTheme',()=>({useTheme:()=>({theme:'dark'})}));
vi.mock('../../../theme/colors',()=>({getThemeTokens:()=>({danger:'red'}),withAlpha:()=>''}));
vi.mock('../../../lib/session-state',()=>({loadSessionState:()=>({language:'es'})}));
vi.mock('../../../lib/use-live-module-data',()=>({useLiveModuleData:()=>{}}));
vi.mock('../../main/native-module-visibility',()=>({useNativeModuleVisible:()=>true,NativeModuleContext:React.createContext(null)}));
vi.mock('../../../components/server/module-settings-pages',()=>({useRegisterModuleSettingsPage:()=>{}}));
vi.mock('../../../components/server/ModuleLoading',()=>({ModuleLoading:'loading'}));
vi.mock('../../../components/ui/ModuleSettingsDrawer',()=>({ModuleSettingsDrawer:({children,footer,...p}:any)=>React.createElement('drawer',p,children,footer)}));
vi.mock('../../../components/ui/PanelText',()=>({PanelText:'Text'}));
vi.mock('../../../components/ui/Input',()=>({Input:'input'}));
vi.mock('../../../components/ui/Button',()=>({Button:'button'}));
vi.mock('../../../components/ui/Select',()=>({Select:'select'}));
vi.mock('../../../components/ui/Modal',()=>({Modal:'modal'}));
vi.mock('../../../components/ui/ConfirmationModal',()=>({ConfirmationModal:'confirm'}));
vi.mock('../../../features/app/Ti',()=>({Ti:'icon'}));
vi.mock('../../../features/app/tabler-icons',()=>Object.fromEntries(['TablerCheck','TablerPlus','TablerTrash','TablerFile','TablerChevronLeft','TablerChevronRight','TablerRefresh'].map(k=>[k,'icon'])));
vi.mock('../../../api/serverApi',()=>({callServerApi:io.api,unwrap:(r:any)=>r.data?.data??r.data,withFreshGateway:(f:any)=>f(),withJob:io.job}));
import {OpDialog,ShareDialog} from './files-dialogs';
import {PermissionsDrawer,PrivacySection} from './FilesPermissions';
import {FormDrawer} from '../../../components/ui/FormDrawer';
const Privacy=({onClose,onToast}:any)=><FormDrawer visible onClose={onClose} title="fixture"><PrivacySection panelId="box" token="token" dir="/fixture" onToast={onToast}/></FormDrawer>;
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
let tree:ReactTestRenderer;
beforeEach(()=>{ for(const fn of Object.values(io))fn.mockReset().mockResolvedValue({ok:true,data:[]});io.job.mockResolvedValue(null); });
afterEach(async()=>{if(tree)await act(async()=>tree.unmount());});
const entries:any[]=[
 ['files chmod',PermissionsDrawer,{entry:{name:'file.txt',path:'/fixture/file.txt',type:'file',size:1,isDir:false}},['640'],io.api,'PUT'],
 ...['copy','chown','compress','extract'].map(kind=>[`files ${kind}`,OpDialog,{kind,entry:{name:'file.txt',path:'/fixture/file.txt',isDir:false}},[kind==='chown'?'fixture':kind==='compress'?'/fixture/archive.tar.gz':'/fixture/new'],io.api,kind==='chown'?'PUT':'POST'])
];
it.each(entries)('%s keeps its draft on denied save, suppresses duplicate presses, and permits retry',async(_label,Component,props,values,transport,operation)=>{
 const saved=vi.fn(),closed=vi.fn(),behindError=vi.fn();
 await act(async()=>{tree=create(<Component panelId="box" token="token" accountId="7" onClose={closed} onSaved={saved} onDone={saved} onAssigned={saved} onSent={saved} onError={behindError} {...props}/>);});
 await act(async()=>values.forEach((value:string,i:number)=>tree.root.findAllByType('input' as any)[i].props.onChangeText(value)));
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
 const call=transport.mock.calls[1];expect(call).toContain(operation);
});
it.each(['privacy','share'])('%s retains a rejected confirmation and its underlying drawer',async(kind)=>{
 io.api.mockImplementation(async(_p,_t,_method,route)=>({ok:true,data:route.startsWith('/api/files/privacy')?{protected:true,users:['fixture'],enforcement:{enforced:true}}:route==='/api/files/share/roots'?[{root:'/fixture',label:'Fixture'}]:[{id:'share1',path:'/fixture/file',url:'https://example.invalid/s',revoked:false}]}));
 const close=vi.fn();
 await act(async()=>{tree=create(kind==='privacy'?<Privacy onClose={close} onToast={()=>{}}/>:<ShareDialog panelId="box" token="token" seedPath="/fixture/file" onClose={close} onToast={()=>{}}/>);});
 await act(async()=>tree.root.findAllByType('button' as any).find(n=>n.props.variant==='danger')!.props.onPress());
 const confirmation=()=>tree.root.findByType('confirm' as any);io.api.mockResolvedValueOnce({ok:false,error:'Action denied'});
 await act(async()=>{await expect(confirmation().props.onConfirm()).rejects.toThrow('Action denied');});
 expect(confirmation().props.visible).toBe(true);expect(confirmation().props.submitting).toBe(false);expect(close).not.toHaveBeenCalled();
 expect(tree.root.findByType('drawer' as any)).toBeDefined();
 await act(async()=>confirmation().props.onConfirm());expect(tree.root.findAllByType('confirm' as any)).toHaveLength(0);expect(close).not.toHaveBeenCalled();
});

it.each(['privacy','share'])('%s submits its inline form once and shows errors beside the retained draft',async(kind)=>{
 io.api.mockImplementation(async(_p,_t,_m,route)=>({ok:true,data:route.startsWith('/api/files/privacy')?{protected:false}:route==='/api/files/share/roots'?[{root:'/fixture',domain:'example.invalid'}]:[]}));
 const close=vi.fn(),toast=vi.fn();
 await act(async()=>{tree=create(kind==='privacy'?<Privacy onClose={close} onToast={toast}/>:<ShareDialog panelId="box" token="token" seedPath="/fixture/file" onClose={close} onToast={toast}/>);});
 if(kind==='privacy')await act(async()=>{const fields=tree.root.findAllByType('input' as any);fields[1].props.onChangeText('fixture');fields[2].props.onChangeText('fixture-password');});
 const draft=tree.root.findAllByType('input' as any).map(n=>n.props.value);
 const submit=()=>tree.root.findAllByType('button' as any).find(n=>n.props.loading!==undefined)!;
 let finish!:(r:any)=>void;io.api.mockClear().mockImplementationOnce(()=>new Promise(r=>{finish=r}));
 await act(async()=>{submit().props.onPress();submit().props.onPress();tree.root.findByType('drawer' as any).props.onClose();});
 expect(io.api).toHaveBeenCalledOnce();expect(close).not.toHaveBeenCalled();
 await act(async()=>finish({ok:false,error:'Not authorized'}));
 expect(tree.root.findAllByType('Text' as any).some(n=>n.children.includes('No tienes permiso para realizar esta operación.'))).toBe(true);expect(toast).not.toHaveBeenCalled();
 expect(tree.root.findAllByType('input' as any).map(n=>n.props.value)).toEqual(draft);expect(submit().props.loading).toBe(false);
 await act(async()=>submit().props.onPress());expect(toast).toHaveBeenCalledOnce();
});
