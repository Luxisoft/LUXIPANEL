import React from 'react';
import { act, create, type ReactTestRenderer, type ReactTestRendererJSON } from 'react-test-renderer';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ request: vi.fn(), download: vi.fn(), pick: vi.fn(), add: vi.fn(), paste: vi.fn(), attachments: [] as unknown[], share: vi.fn(), notice: null as unknown, types: [] as string[], conversationId: 'chat-1' as string | null }));
vi.mock('react-native', () => ({
  View: 'View', Text: 'Text', Pressable: 'Pressable', Image: 'Image', ActivityIndicator: 'Spinner',
  FlatList: ({ data, renderItem, ListFooterComponent }: any) =>
    React.createElement('View', {}, data.map((item: any) => <React.Fragment key={item.key}>{renderItem({ item })}</React.Fragment>), ListFooterComponent),
}));
vi.mock('lucide-react-native', () => ({ ClipboardPaste: 'Icon', CloudUpload: 'Icon', Download: 'Icon', FileText: 'Icon', Paperclip: 'Icon', Server: 'Icon', Upload: 'Icon' }));
vi.mock('../ui/FormSheet', () => ({ FormSheet: ({ visible, children, title, onClose }: any) => visible ? React.createElement('Sheet', { title, onClose }, children) : null }));
vi.mock('../ui/Button', () => ({ Button: 'Button' }));
vi.mock('../ui/IconButton', () => ({ IconButton: 'Button' }));
vi.mock('../ui/SegmentedControl', () => ({ SegmentedControl: 'Tabs' }));
vi.mock('./ServerFilePicker', () => ({ ServerFilePicker: 'Picker' }));
vi.mock('../../api/serverApi', () => ({
  callServerApi: mocks.request, downloadServerFile: mocks.download, unwrap: (response: any) => response.data,
  getDirect: () => ({ baseUrl: 'https://panel.test', jwt: 'test-session' }),
}));
vi.mock('../../features/assistant/hooks', () => ({ useAssistantSession: () => ({ conversationId: mocks.conversationId }), useAssistantComposer: () => ({ attachmentTypes: mocks.types, attachments: [] }) }));
vi.mock('../../features/assistant/chat-controller', () => ({ chatController: { pickFile: mocks.pick, addAttachments: mocks.add, pasteImage: mocks.paste } }));
vi.mock('../../features/assistant/chat-store', () => ({ chatStore: { getChat: () => ({ notice: mocks.notice, attachments: mocks.attachments }) } }));
vi.mock('../../lib/blob-base64', () => ({ blobToBase64: async () => 'QUJD' }));
vi.mock('expo-file-system/legacy', () => ({ cacheDirectory: '/cache/', EncodingType: { Base64: 'base64' }, writeAsStringAsync: async () => {}, deleteAsync: async () => {} }));
vi.mock('expo-sharing', () => ({ shareAsync: mocks.share }));
vi.mock('../../hooks/useTheme', () => ({ useTheme: () => ({ theme: 'dark' }) }));
vi.mock('../../theme/panel-palette', () => ({ getActivePalette: () => null }));

import { NativeConversationMedia } from './NativeConversationMedia';
import { nativeChatControls } from '../../i18n/native-chat-controls';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
let tree: ReactTestRenderer | undefined;
beforeEach(() => { mocks.conversationId = 'chat-1'; mocks.notice = null; mocks.attachments = []; mocks.types = ['image/png', 'application/pdf']; mocks.add.mockReturnValue(1); mocks.download.mockResolvedValue({ size: 3 }); mocks.request.mockResolvedValue({ ok: true, data: { items: [] } }); });
afterEach(async () => { if (tree) await act(async () => tree!.unmount()); tree = undefined; vi.clearAllMocks(); });

const t = nativeChatControls('es').media;
const find = (label: string) => tree!.root.findAll(node => typeof node.type === 'string' && (node.props.accessibilityLabel === label || node.props.label === label))[0];
const press = async (label: string) => act(async () => { await find(label).props.onPress(); });
const alert = () => tree!.root.findAll(node => node.type === ('Text' as any) && node.props.accessibilityRole === 'alert')[0]?.props.children;
const content = () => tree!.root.findAll(node => node.type === ('Text' as any)).map(node => [node.props.children].flat().join('')).join('\n');
const close = vi.fn();
const open = async (attachments: unknown[] = []) => {
  mocks.request.mockResolvedValue({ ok: true, data: { items: [{ attachments }] } });
  await act(async () => { tree = create(<NativeConversationMedia panelId="panel" token="token" language="es" visible onClose={close} />); });
};
const photo = { id: 'photo', name: 'photo.png', mimeType: 'image/png' }, pdf = { id: 'document', name: 'document.pdf', mimeType: 'application/pdf' };

// react-test-renderer accepts raw strings in a View, while the native renderer
// rejects them. Check the actual rendered tree, including whitespace and zeros.
function invalidNativeText(nodes: ReactTestRendererJSON | ReactTestRendererJSON[] | null): string[] {
  const errors: string[] = [];
  function visit(node: ReactTestRendererJSON) {
    for (const child of node.children ?? []) {
      if (typeof child === 'object') visit(child);
      else if (node.type !== 'Text') errors.push(`${node.type}: ${JSON.stringify(child)}`);
    }
  }
  for (const node of Array.isArray(nodes) ? nodes : nodes ? [nodes] : []) visit(node);
  return errors;
}

it.each(['new', 'empty', 'loading', 'error', 'attachments'])('opens Multimedia without raw text outside Text (%s)', async (state) => {
  if (state === 'new') mocks.conversationId = null;
  if (state === 'loading') mocks.request.mockReturnValueOnce(new Promise(() => {}));
  if (state === 'error') mocks.request.mockResolvedValueOnce({ ok: false });
  if (state === 'attachments') mocks.request.mockResolvedValueOnce({ ok: true, data: { items: [{ attachments: [
    { id: 'photo', name: 'photo.png', mimeType: 'image/png' },
    { id: 'document', name: 'document.pdf', mimeType: 'application/pdf' },
  ] }] } });
  const props = { panelId: 'panel', token: 'token', language: 'es', onClose: vi.fn() };
  await act(async () => { tree = create(<NativeConversationMedia {...props} visible={false} />); });
  await act(async () => { tree!.update(<NativeConversationMedia {...props} visible />); });
  expect(invalidNativeText(tree!.toJSON())).toEqual([]);
  if (state === 'new' || state === 'empty') expect(content()).toContain(nativeChatControls('es').media.emptyConversation);
  if (state === 'loading') expect(tree!.root.findAllByType('Spinner' as any)).toHaveLength(1);
  if (state === 'error') expect(tree!.root.findAllByType('Text' as any).some((node) => node.props.accessibilityRole === 'alert')).toBe(true);
  if (state === 'attachments') {
    await press('photo.png');
    expect(tree!.root.findAllByType('Image' as any)).toHaveLength(2);
    expect(invalidNativeText(tree!.toJSON())).toEqual([]);
  }
});

it('shows the upload zone only in the empty sections and round buttons in the others', async () => {
  await open([photo]);
  const zone = () => tree!.root.findAllByProps({ testID: 'upload-zone' }).length;
  const tabs = () => tree!.root.findByType('Tabs' as any).props;
  expect(tabs().items.map((item: any) => item.count)).toEqual([1, 1, 0]);
  expect(zone()).toBe(0);
  expect(find(t.fromDevice).props.shape).toBe('round');
  await act(async () => tabs().onChange('docs'));
  expect(zone()).toBeGreaterThan(0);
  expect(content()).toContain('Formatos permitidos: PNG, PDF.');
  expect(content()).toContain(t.emptyDocuments);
});

it('uploads in one step and stays open when the picker is cancelled or the file is too large', async () => {
  await open();
  mocks.pick.mockResolvedValueOnce(0);
  await press(t.fromDevice);
  expect(close).not.toHaveBeenCalled(); expect(alert()).toBeUndefined();
  mocks.pick.mockImplementationOnce(async () => { mocks.notice = { kind: 'attachTooLarge' }; return 0; });
  await press(t.fromDevice);
  expect(close).not.toHaveBeenCalled(); expect(alert()).toContain('6 MB');
  mocks.pick.mockResolvedValueOnce(2);
  await press(t.fromDevice);
  expect(close).toHaveBeenCalledOnce();
});

it('goes back from the server picker to Multimedia and closes after attaching', async () => {
  await open();
  await press(t.fromServerTitle);
  const sheet = () => tree!.root.findByType('Sheet' as any).props;
  expect(sheet().title).toBe(t.fromServerTitle);
  expect(tree!.root.findByType('Picker' as any).props.types).toEqual(mocks.types);
  await act(async () => sheet().onClose());
  expect(sheet().title).toBe(t.mediaTitle); expect(close).not.toHaveBeenCalled();
  await press(t.fromServerTitle);
  mocks.add.mockReturnValueOnce(0); mocks.notice = { kind: 'attachTooMany' };
  const attach = () => tree!.root.findByType('Picker' as any).props.onAttach([{ name: 'a.png' }]);
  expect(attach()).toBeTruthy(); expect(close).not.toHaveBeenCalled();
  expect(attach()).toBeNull(); expect(close).toHaveBeenCalledOnce();
});

it('attaches and downloads what is already in the chat, within what the AI accepts', async () => {
  await open([photo, pdf]);
  await press(`${t.download}: document.pdf`);
  expect(mocks.share).toHaveBeenCalledOnce();
  await press(`${t.attachToChat}: document.pdf`);
  expect(mocks.add).toHaveBeenCalledWith('panel', [{ name: 'document.pdf', mime: 'application/pdf', dataBase64: 'QUJD' }]);
  expect(close).toHaveBeenCalledOnce();
  mocks.download.mockResolvedValueOnce({ size: 9_000_000 });
  await press(`${t.attachToChat}: photo.png`);
  expect(alert()).toContain('6 MB'); expect(mocks.add).toHaveBeenCalledOnce();
});

it('offers no upload when the AI only reads text', async () => {
  mocks.types = [];
  await open([photo]);
  expect(find(t.fromDevice)).toBeUndefined();
  await press(`${t.attachToChat}: photo.png`);
  expect(alert()).toBe(t.unsupported); expect(mocks.download).not.toHaveBeenCalled();
});

it('pastes the copied image and stays open when there is none', async () => {
  await open();
  await press('Pegar imagen');
  expect(mocks.paste).toHaveBeenCalledWith('panel');
  expect(close).not.toHaveBeenCalled();
  mocks.paste.mockImplementationOnce(async () => { mocks.attachments = [{}]; });
  await press('Pegar imagen');
  expect(close).toHaveBeenCalledTimes(1);
});
