
interface Array<T> {
	forEach<U>(callbackfn: (this: U, value: T, index: number, array: T[]) => void, thisArg?: U): void;
}

// Auto-infer the TabScroller constructor and its instance members from the
// actual implementation in Scripts/WebUI/UI.js instead of maintaining them by hand.
type TabScrollerInstance = InstanceType<typeof import("../Scripts/WebUI/UI.js")["TabScroller"]>;
type TabScroller = TabScrollerInstance;
declare const TabScroller: new (parent: HTMLElement, hasButtons?: boolean) => TabScrollerInstance;

type PermissionMap = "camera" | "microphone" | "fullscreen";

interface Application {
	[key: string]: unknown;
	id: string;
	title?: string;
	src?: string;
	resizable?: boolean;
	fixed?: boolean;
	scroll?: boolean;
	hidden?: boolean;
	permissions?: PermissionMap[];
	moveEvents?: boolean;
	classes?: string[];
	minWidth?: number;
	minHeight?: number;
	audioVisualizer?: boolean;
	screensaver?: boolean;
	wallpaper?: boolean;
	iconUrl?: string;
	iconPixelated?: boolean;
	accentColor?: string;
	distSrc?: string;
	altUrls?: string[];
	borderless?: boolean;
	launch?: boolean;
	exists?: boolean;
	/** When true, opening the app spawns an extra window instance instead of reusing the open one. */
	multiple?: boolean;
	/** Internal: spawned windows with this flag do not add an app button to the wallpaper. */
	fileTypes?: string[];
}

interface DialogState {
	title: string;
	x: number;
	y: number;
	z: number;
	width: number;
	height: number;
	open: boolean;
	maximized: boolean;
}

interface DialogDropState {
	state: DialogState;
	app: Application;
	/** Pointer position relative to the window centre when the drag started, in pixels. */
	offset?: Coord;
}

interface Coord {
	x: number;
	y: number;
}

interface Bounds {
	top: number;
	left: number;
	right: number;
	bottom: number;
}

type Side = "left" | "right" | "top" | "bottom";

type DesktopState = {[key: string]: DialogState};
type DialogMap = {[id: string]: Dialog};
type DragFunction = (dialog: Dialog, offset: ClickOffset, difference: Coord) => void;
type WindowCallback<T=WindowManager> = (this: T, dialog: Dialog, id: string) => undefined | boolean;


declare global {
interface HTMLElementEventMap {
	webkitTransitionEnd: TransitionEvent;
	webkitAnimationEnd: AnimationEvent;
	webkitAnimationIteration: AnimationEvent;
	webkitAnimationStart: AnimationEvent;
}

interface GraphicsBase {
	canvas: HTMLCanvasElement;
}

interface Graphics2D extends GraphicsBase {
	ctx: CanvasRenderingContext2D;
	resize() : any;
}
}

type MessageType = "dialog-state" | "open" | "window-size" | "window-move" | "window-open" | "window-close" | "window-maximize" | "windowMove" | "mouseUp" | "launchOverlay" | "prepareToLaunchOverlay" | "readyToLaunchOverlay" | "identify" | "identity" | "pip" | "visualizers" | "theme" | "settings-change" | "os" | "register-file-handler" | "mount-directory" | "get-mounted-directory";

type Flags = Record<string, any> & {
	aeroSnap: boolean;
	updateRateLimit: boolean;
	useDragOverlay: boolean;
	broadcastWindowMoves: boolean;
	useAnimations: boolean;
	ieDropCompatibleMode: boolean;
	bootAnimation: boolean;
	verboseLogs: boolean;
	noBlurFullscreen: boolean;
	useTransform: boolean;
	useScale: boolean;
	compositorResize: boolean;
	useViewTransitionMaximize: boolean;
	preserveMaximizeAspect: boolean;
	exposeAndDesktops: boolean;
	enableExtensions: boolean;
};

type SnapZone = SnapType | "";

type NoArgHook = (this: Extension) => void;
type DialogHook = (this: Extension, dialog: Dialog) => void;
type WindowDragStartHook = (this: Extension, dialog: Dialog, direction: number, isTouch: boolean) => void;
type WindowResizeDragStartHook = WindowDragStartHook;
type WindowSnapZoneChangeHook = (this: Extension, dialog: Dialog, snapZone: SnapZone, previousSnapZone: SnapZone, isTouch: boolean, direction: number) => void;
type WindowDragMoveHook = (this: Extension, dialog: Dialog, info: WindowDragMoveInfo) => void;
type WindowDragEndHook = (this: Extension, dialog: Dialog, info: WindowDragEndInfo) => void;

interface WindowDragMoveInfo {
	x: number;
	y: number;
	isTouch: boolean;
	direction: number;
	snapZone: SnapZone;
	previousSnapZone: SnapZone;
}

interface WindowDragEndInfo {
	snapZone: SnapZone;
	direction: number;
	isTouch: boolean;
	releasedInSnapZone: boolean;
	snapped: boolean;
}

interface Extension {
	// [key: string]: any;
	id: string;
	name?: string;
	description?: string;
	enabled?: boolean;
	settings?: Record<string, unknown>;
	stylesheet?: string;
	styleSheet?: string;
	css?: string;
	flags?: PropertyDescriptorMap;
	instance?: unknown;
	onEnable?: NoArgHook;
	onDisable?: NoArgHook;
	onWindowLaunch?: DialogHook;
	onWindowOpen?: DialogHook;
	onWindowClose?: DialogHook;
	onWindowMove?: DialogHook;
	onWindowDragStart?: WindowDragStartHook;
	onWindowResizeDragStart?: WindowResizeDragStartHook;
	onWindowSnapZoneChange?: WindowSnapZoneChangeHook;
	onWindowDragMove?: WindowDragMoveHook;
	onWindowDragEnd?: WindowDragEndHook;
}

type HookName = {
	[K in keyof Extension]-?: NonNullable<Extension[K]> extends (...a: any[]) => any ? K : never;
}[keyof Extension];

type HookArgs<K extends HookName> = Parameters<NonNullable<Extension[K]>>;

type HookResult<K extends HookName> = ReturnType<NonNullable<Extension[K]>>;

interface AppManager {
	apps: Record<string, Application>;
	fileTypes: Record<string, string>;
	addApp(app: Application): void;
	getApp(id: string): Application | undefined;
	getAppForFileType(extension: string): Application | undefined;
}

interface WindowSnap {
	_snapped: string;
	snap(type: SnapType, dialog: Dialog): void;
	fadeOut(): void;
}

interface Vector {
	x: number;
	y: number;
}

interface WindowElement extends HTMLDivElement {
	dialog?: Dialog;
}

interface Window {
	showDirectoryPicker?: (options?: { id?: string; mode?: "read" | "readwrite"; startIn?: string }) => Promise<FileSystemDirectoryHandle>;
}

interface WindowProperties {
	scrollbars: boolean;
	resizable: boolean;
	status: boolean;
	location: boolean;
	toolbar: boolean;
	menubar: boolean;
	width: number;
	height: number;
	left: number;
	top: number;
}

interface Identity {
	name: string;
}

interface LVMessage {
	type: MessageType;
	data: unknown;
	id: string;
}

interface WindowManager {
    _windows: DialogMap;
	windows: DialogMap;
	installedApps: Application[];
	extensions: Extension[];
	loaded: boolean;
	isDragging: boolean;
	installApp(url: string, title?: string, id?: string, iconUrl?: string, iconPixelated?: boolean): Dialog;
	loadApp(application: Application): Dialog;
	launchApp(application: Application): Dialog | null;
	spawnApp(application: Application): Dialog | null;
	openApp(application: Application): Dialog | null;
	registerExtension(extension: Extension): Extension | null;
	getExtension(id: string): Extension | null;
	toggleExtensionEnabled(ext: Extension | null, enabled?: boolean): boolean;
	hasExtensionHook(hook: HookName): boolean;
	notifyExtension<K extends HookName>(
		ext: Extension | null | undefined,
		hook: K,
		...args: HookArgs<K>
	): HookResult<K> | undefined;
	notifyExtensions<K extends HookName>(
		hook: K,
		...args: HookArgs<K>
	): void;
}

interface Dialog {
	x: number;
	y: number;
	z: number;

	width: number;
	height: number;

	minWidth: number;
	minHeight: number;
	maxWidth: number;
	maxHeight: number;

	top: number;
	left: number;
	right: number;
	bottom: number;

	aspectRatio: number;

	useTransform: boolean;
	useScale: boolean;

	maximized: boolean;
	killable: boolean;
	isOpen: boolean;

	// The box a tiled window is drawn at, in window-area coordinates, recorded so a
	// drag out of the group can remap the grab point without measuring the element.
	_snapFrame?: { x: number; y: number; width: number; height: number };
	_mountedDirectory?: FileSystemDirectoryHandle | null;

	href: string;

	body: HTMLElement | null;
	content: HTMLElement | null;
	frame: HTMLIFrameElement | null;
	titleBar: HTMLElement | null;

	position: Vector;
	target: HTMLElement;
	application: Application;
	_killing?: boolean;
	snapped: boolean;
	heightSnapped: boolean;

	windowTarget?: WindowElement | null;

	open(): void;
	close(): void;
	launch(): void;
	maximize(): void;
	toggleMaximized(enable?: boolean): void;
	getButton(index: number): HTMLButtonElement;
	move(x?: number, y?: number, update?: boolean, animate?: boolean): void;
	resize(width?: number, height?: number, direction?: ResizeDirection): void;
}


declare function ClickOffset(): {
	new (): ClickOffset;

	windowBounds: Bounds;
}
declare function WindowManager(): {
	new (): WindowManager;

	windowBounds: Bounds;
}
declare function DesktopManager(): {
	new (): DesktopManager;

	windowBounds: Bounds;
}
declare function Dialog(): void;


declare function Helpers(): {
	new (): Helpers;
	getDesktopFile(element: Element | null): File | null;
	addDesktopFile(file: File, clientX: number, clientY: number, onFileClick?: (file: File) => void, onFileDoubleClick?: (file: File) => void, folder?: Element): HTMLElement;
	getFileExtension(value: string | URL | File): string;
	hasLvosFilePayload(event: DragEvent): boolean;
	getRect(element: Element | null, index?: number): DOMRect | null;
	toPixels(value: number): string;
}


interface WindowTile {
	// Absent on a gap tile, which only reserves space in the group.
	id?: string;
	width?: number; // Share of the group along this axis, 0 to 1.
	height?: number;
	gap?: boolean;
	direction?: 'horizontal' | 'vertical';
	group?: boolean;
}

interface WindowGroup {
	direction?: 'horizontal' | 'vertical';
	items?: (WindowTile | WindowGroup)[];
	// The group's members in layout order, gap tiles included.
	windows: WindowTile[];
	// The element that reserves a gap tile's share of this group's snap row.
	spacer?: HTMLElement | null;
}

type ResizeDirection = "bottom-right"|"bottom-left"|"top-right"|"top-left"|"bottom"|"right"|"top"|"left";

interface Transform {
	x?: number;
	y?: number;
	z?: number;
	skewX?: number;
	skewY?: number;
	scaleX?: number;
	scaleY?: number;
	rotate?: number;
	rotateX?: number;
	rotateY?: number;
	rotateZ?: number;
}

type TransitionEndCallback = ((name:string)=>boolean) | string;

type CustomElementList = [string, CustomElementConstructor, keyof HTMLElementTagNameMap][];

type DigitGetter = (value: number, pos: number) => number;

type DragHandler = (ev: PointerEvent | MouseEvent) => void;

interface WindowOpenProperties {
	scrollbars?: boolean;
	resizable?: boolean;
	status?: boolean;
	location?: boolean;
	toolbar?: boolean;
	menubar?: boolean;
	width?: number;
	height?: number;
	left?: number;
	top?: number;
}

type AnimationState = { timer: number, frame: number, handler: ((this: HTMLElement, ev: TransitionEvent) => any) | null, active: boolean, flip: boolean, cancel: ()=>void };

type SnapType = "maximize" | "left" | "right" | "height";

type VfsCallback<T = any> = (err: VfsError | null, result?: T) => void;

interface VfsError {
	code: string;
	path?: string;
	message?: string;
}

interface VfsFileInfo {
	type: "file" | "dir";
	kind?: string;
	size: number;
	created: number;
	modified: number;
	meta?: any;
}

interface LayoutIconPosition {
	x: number;
	y: number;
}

interface DesktopLayout {
	version: 1;
	icons: { [filename: string]: LayoutIconPosition };
}

interface VfsMount {
	driver?: FSDriver;
	source?: string;
}

interface VfsResolved {
	driver?: FSDriver;
	path?: string;
	err?: VfsError;
}

interface VfsWatchEvent {
	type: string;
	path: string;
}

type VfsWatchCallback = (event: VfsWatchEvent) => void;

interface FSDriver {
	readOnly: boolean;
	init(cb: VfsCallback<void>): void;
	stat(path: string, cb: VfsCallback<VfsFileInfo>): void;
	readdir(path: string, cb: VfsCallback<string[]>): void;
	read(path: string, cb: VfsCallback<any>): void;
	write(path: string, data: any, meta: any, cb: VfsCallback<void>): void;
	mkdir(path: string, cb: VfsCallback<void>): void;
	remove(path: string, cb: VfsCallback<void>): void;
	rename: ((oldPath: string, newPath: string, cb: VfsCallback<void>) => void) | null;
}

interface OmniFS {
	webkitSize: number;
	webkitFs: any;
	apis: string[];
	mounts: { [point: string]: VfsMount };
	watchers: { [path: string]: VfsWatchCallback[] };
	init(api: any, cb?: VfsCallback<void>): any;
	writeToChromeLegacyFS(fileName: string, textData: string): Promise<any>;
	readFromChromeLegacyFS(fileName: string): Promise<any>;
	prototypewriteToOPFS(fileName: string, content: any): Promise<any>;
	mount(point: string, driver: FSDriver, cb: VfsCallback<void>): void;
	bind(source: string, target: string, cb: VfsCallback<void>): void;
	normalize(path: string): string;
	resolve(path: string): VfsResolved;
	stat(path: string, cb: VfsCallback<VfsFileInfo>): void;
	readdir(path: string, cb: VfsCallback<string[]>): void;
	read(path: string, cb: VfsCallback<any>): void;
	write(path: string, data: any, meta: any, cb: VfsCallback<void>): void;
	mkdir(path: string, cb: VfsCallback<void>): void;
	remove(path: string, cb: VfsCallback<void>): void;
	rename(oldPath: string, newPath: string, cb: VfsCallback<void>): void;
	exists(path: string, cb: VfsCallback<boolean>): void;
	mkdirp(path: string, cb: VfsCallback<void>): void;
	copy(src: string, dest: string, cb: VfsCallback<void>): void;
	move(src: string, dest: string, cb: VfsCallback<void>): void;
	rm(path: string, cb: VfsCallback<void>): void;
	watch(path: string, fn: VfsWatchCallback): void;
	unwatch(path: string, fn: VfsWatchCallback): void;
	_notify(path: string, type: string): void;
}

interface SettingsState {
	theme: string;
	colorDebug: boolean;
	squircles: boolean;
	color: string;
	accentColor: string;
	borderSize: number;
	wallpaper: string;
	wallpaperOptions: { value: string, label: string }[];
}

interface SettingsService {
	THEMES: string[];
	getState(): SettingsState;
	getWallpaperOptions(): { value: string, label: string }[];
	setTheme(theme: string): void;
	toggleColorDebug(enabled: boolean): void;
	toggleSquircles(enabled: boolean): void;
	setColor(color: string): void;
	resetColor(): void;
	setAccentColor(color: string): void;
	resetAccentColor(): void;
	setBorderSize(size: number | string): void;
	setWallpaper(value: string): void;
	applyWallpaperDataUrl(dataUrl: string): void;
	installApp(url: string, useProxy?: boolean): void;
}

interface VulpOS {
	wm: WindowManager;
	windowManager: WindowManager;
	fs: OmniFS;
	am: AppManager;
	settings: SettingsService;
	flags: Flags;
	Helpers: typeof Helpers;
	UIBuilder: typeof UIBuilder;
	graphics: GraphicsAPI;
	requestGraphics(cb?: (api: GraphicsAPI) => void): GraphicsAPI;
	ui: {
		UI: any;
		Tab: any;
		TabScroller: typeof TabScroller;
	};
	to(element: string | Element): UIBuilder;
	newTag(type?: string): UIBuilder;
	open(path: string | File | URL | { appId?: string; name?: string; path?: string }): boolean;
	openFile(path: string, args?: any, cb?: VfsCallback<any>): void;
	openAppById(appId: string): Dialog | null;
	pushNotification(notification: Notification): void;
	mountConfig(cb?: VfsCallback<void>): void;
	loadLayout(folder: string, cb: VfsCallback<{ [filename: string]: LayoutIconPosition }>): void;
	saveLayout(folder: string, icons: { [filename: string]: LayoutIconPosition }, cb?: VfsCallback<void>): void;
	loadIconLayout(cb: VfsCallback<{ [filename: string]: LayoutIconPosition }>): void;
	saveIconLayout(icons: { [filename: string]: LayoutIconPosition }, cb?: VfsCallback<void>): void;
	watchLayout(folder: string, fn: (icons: { [filename: string]: LayoutIconPosition }) => void): () => void;
}