import React from 'react';
import {act,create,type ReactTestRenderer} from 'react-test-renderer';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({api:vi.fn(),reload:vi.fn(),data:[{id:'fingerprint-a',comment:'Fixture key'}],ask:vi.fn(),status:{enabled:true} as any,open:vi.fn()}));
vi.mock('react-native',()=>({View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView'}));
vi.mock('expo-clipboard',()=>({setStringAsync:vi.fn()}));
vi.mock('../../../components/ui/FormDrawer',()=>({FormDrawer:'drawer'}));
vi.mock('../../../components/ui/Modal',()=>({Modal:'modal'}));
vi.mock('../../../components/server/ModuleLoading',()=>({ModuleLoading:'loading'}));
vi.mock('../../../components/ui/Input',()=>({Input:'input'}));
vi.mock('../../../components/ui/Button',()=>({Button:'button'}));
vi.mock('../../../components/server/Form',()=>({Field:'field',DialogFooter:'footer',InfoBox:'info'}));
vi.mock('../../../features/app/tabler-icons',()=>({TablerTrash:'trash',TablerCopy:'copy'}));
vi.mock('../../../features/app/Ti',()=>({Ti:'ti'}));
vi.mock('../../main/native-module-visibility',()=>({NativeModuleContext:React.createContext({openModule:mocks.open})}));
vi.mock('../../../components/ui/useConfirmation',()=>({useConfirmation:()=>({askConfirmation:mocks.ask,confirmation:null})}));
vi.mock('../../../hooks/useTheme',()=>({useTheme:()=>({theme:'dark'})}));
vi.mock('../../../theme/colors',()=>({getThemeTokens:()=>({}),withAlpha:()=>''}));
vi.mock('../../../lib/session-state',()=>({loadSessionState:()=>({language:'es'})}));
vi.mock('../../../api/serverApi',()=>({callServerApi:mocks.api,unwrap:(r:any)=>r.data}));
vi.mock('../../../hooks/useServerApi',()=>({useServerResource:(load:()=>unknown)=>{void load();return {data:mocks.api.mock.lastCall?.[3]==='/api/auth/totp/status'?mocks.status:mocks.data,loading:false,reload:mocks.reload};},runServerMutation:async(_p:any,_t:any,fn:any)=>fn()}));
import {ChangePwDialog,SshKeysDialog} from './UserActionDialogs';
(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
let tree:ReactTestRenderer;
beforeEach(()=>{vi.clearAllMocks();mocks.status={enabled:true};mocks.api.mockResolvedValue({ok:true});});
afterEach(async()=>{if(tree)await act(async()=>tree.unmount());});
const close=vi.fn(),toast=vi.fn();
async function mount(){await act(async()=>{tree=create(<SshKeysDialog panelId="box" token="token" user={{id:1001,username:'linux'}} onClose={close} onToast={toast}/>);});}
it('uses the publicKey body required by LUXIPANEL and reloads after creation',async()=>{
 await mount();await act(async()=>tree.root.findByType('input' as any).props.onChangeText('ssh-ed25519 fixture key'));
 await act(async()=>tree.root.findByType('button' as any).props.onPress());
 expect(mocks.api).toHaveBeenCalledWith('box','token','POST','/api/users/1001/ssh-keys',{publicKey:'ssh-ed25519 fixture key',username:'linux'});expect(mocks.reload).toHaveBeenCalledOnce();expect(close).not.toHaveBeenCalled();expect(tree.root.findByType('input' as any).props.value).toBe('');
});
it('confirms deletion and uses the collection route with keyId, preserving the drawer',async()=>{
 await mount();mocks.api.mockClear();await act(async()=>tree.root.findByType('Pressable' as any).props.onPress());expect(mocks.api).not.toHaveBeenCalled();
 const action=mocks.ask.mock.calls[0][2].find((v:any)=>v.style==='destructive');await act(async()=>action.onPress());
 expect(mocks.api).toHaveBeenCalledWith('box','token','DELETE','/api/users/1001/ssh-keys',{keyId:'fingerprint-a',username:'linux'});expect(close).not.toHaveBeenCalled();expect(mocks.reload).toHaveBeenCalledOnce();
});
it('keeps the key draft and exposes a permission error without claiming success',async()=>{
 mocks.api.mockResolvedValue({ok:false,error:'Permiso denegado'});await mount();await act(async()=>tree.root.findByType('input' as any).props.onChangeText('ssh-ed25519 fixture'));
 await act(async()=>tree.root.findByType('button' as any).props.onPress());expect(tree.root.findByType('input' as any).props.value).toBe('ssh-ed25519 fixture');expect(JSON.stringify(tree.toJSON())).toContain('No tienes permiso para realizar esta operación.');expect(mocks.reload).not.toHaveBeenCalled();expect(toast).not.toHaveBeenCalled();
});
const changePassword=()=>act(async()=>{tree=create(<ChangePwDialog panelId="box" token="token" user={{id:1001,username:'linux'}} onClose={close} onToast={toast}/>);});
const footer=()=>(tree.root.findByType('drawer' as any).props.footer as React.ReactElement<any>).props;
it('sends the new password with the second factor of the person who changes it',async()=>{
 await changePassword();expect(footer().disabled).toBe(false);
 const [password,code]=tree.root.findAllByType('input' as any);
 await act(async()=>{password!.props.onChangeText('fixture-password');code!.props.onChangeText(' 123456 ');});
 await act(async()=>footer().onSubmit());
 expect(mocks.api).toHaveBeenCalledWith('box','token','PUT','/api/users/1001/password',{password:'fixture-password',totpCode:'123456'});expect(close).toHaveBeenCalledOnce();
});
it('without 2FA it asks to turn it on and opens that place instead of a form that would be refused',async()=>{
 mocks.status={enabled:false};await changePassword();
 expect(tree.root.findAllByType('input' as any)).toHaveLength(0);expect(footer().disabled).toBe(true);expect(tree.root.findAllByType('Text' as any).some(node=>node.children.includes('Necesitas activar 2FA'))).toBe(true);
 await act(async()=>tree.root.findByProps({accessibilityRole:'link'}).props.onPress());expect(mocks.open).toHaveBeenCalledWith('settings','security');
});
