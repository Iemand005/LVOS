/// <reference path="./node_modules/com-types/lib.com.d.ts" />
/// <reference path="./node_modules/com-types/lib.com.web.d.ts" />

export {};

interface DocumentPictureInPictureOptions {
	width?: number;
	height?: number;
	disallowReturnToOpener?: boolean;
	preferInitialWindowPlacement?: boolean;
}

interface DocumentPictureInPictureEvent extends Event {
	window: Window;
}

interface DocumentPictureInPicture extends EventTarget {
	window: Window | null;
	requestWindow(options?: DocumentPictureInPictureOptions): Promise<Window>;
	onenter: ((this: DocumentPictureInPicture, ev: DocumentPictureInPictureEvent) => any) | null;
	addEventListener(
		type: "enter",
		listener: (this: DocumentPictureInPicture, ev: DocumentPictureInPictureEvent) => any,
		options?: boolean | AddEventListenerOptions
	): void;
}

interface CustomElementsByIs {
    time: {
        "odometer-time": OdometerTime;
        "odometer-display": OdometerDisplay;
    };
	span: {
		"odometer-track": OdometerDigit;
	}
}


type CustomElementsByIds = typeof customs;

type CustomElementNames = keyof CustomElementsByIds;
type CustomTag = CustomElementsByIds[CustomElementNames]["extends"];
type ClassOf<N extends CustomElementNames> = CustomElementsByIds[N]["constructor"];
type CustomElementName<T extends CustomTag> = { [K in CustomElementNames]: CustomElementsByIds[K]["extends"] extends T ? K : never }[CustomElementNames];


declare global {
	type Cursor = "alias" | "all-scroll" | "auto" | "cell" | "context-menu" | "col-resize" | "copy" | "crosshair" | "default" | "e-resize" | "ew-resize" | "grab" | "grabbing" | "help" | "move" | "n-resize" | "ne-resize" | "nesw-resize" | "ns-resize" | "nw-resize" | "nwse-resize" | "no-drop" | "none" | "not-allowed" | "pointer" | "progress" | "row-resize" | "s-resize" | "se-resize" | "sw-resize" | "text" | "vertical-text" | "w-resize" | "wait" | "zoom-in" | "zoom-out" | "initial";

	type CustomElementMap = {[name: string]: { constructor: CustomElementConstructor, extends: keyof HTMLElementTagNameMap }};

	
	interface Window {
		MSInputMethodContext: unknown | undefined;
		documentMode?: number;

		documentPictureInPicture: DocumentPictureInPicture | undefined;

		inspect?: (value: any) => void;

		GearsFactory?: unknown;


		appManager: AppManager;
		windowManager: WindowManager;
		windows?: Dialog[];
		flags: Flags;
		os: VulpOS;
		Helpers: HelpersStatic;
		mobileFrameManager?: {
			_frames?: Record<string, HTMLIFrameElement>;
			getActiveFrame?: () => HTMLIFrameElement | null;
		};

		__LVMessengerReceive?: (type: MessageType, data: any, source?: string) => void;
		__LVMessenger?: {
			accent?: HTMLMetaElement;
		};

		desktopManager: DesktopManager;

		metaThemeColor?: HTMLMetaElement;

		wb: string;

	}

	interface DocumentPictureInPicture extends EventTarget {
		readonly window: Window | null;
		requestWindow(options?: DocumentPictureInPictureOptions): Promise<Window>;
		onenter: ((this: DocumentPictureInPicture, ev: Event) => any) | null;
	}

	interface DocumentPictureInPictureOptions {
		width?: number;
		height?: number;
		disallowReturnToOpener?: boolean;
		preferInitialWindowPlacement?: boolean;
	}

	interface Document {
		documentMode?: number;

		createElement<K extends CustomTag, I extends CustomElementName<K>>(tagName: K, options: { is: I }): HTMLElementTagNameMap[K] | InstanceType<ClassOf<I>>;
	}

	interface GlobalEventHandlers {
		attachEvent?(event: string, listener: (this: Document, ev?: any) => any): boolean;
		detachEvent?(event: string, listener: (this: Document, ev?: any) => any): void;
	}

	interface HTMLScriptElement {
		readyState?: DocumentReadyState | "uninitialized" | "loaded";
	}

	interface Element {
		setAttribute(qualifiedName: "is", value: CustomElementNames): void;
		// classList?: DOMTokenList;
		get classList(): DOMTokenList | undefined;
		set classList(value: string);
	}

	interface Navigator {
		getUserMedia?(
			constraints: MediaStreamConstraints,
			successCallback: (stream: MediaStream) => void,
			errorCallback: (error: Error) => void
		): void;
		webkitGetUserMedia?: Navigator['getUserMedia'];
		mozGetUserMedia?: Navigator['getUserMedia'];
	}

	interface HTMLElement {
		msRequestFullscreen?: () => Promise<void> | void;
		// ontransitionend?: () => void;
		/** rAF id of the FLIP that is currently playing its frame on this element, if any. */
		_flipFrame?: number;
		_animationState?: AnimationState;
	}

	interface HTMLElementEventMap {
		webkitTransitionEnd: TransitionEvent;
		webkitAnimationEnd: AnimationEvent;
		webkitAnimationIteration: AnimationEvent;
		webkitAnimationStart: AnimationEvent;
	}

	interface ActiveXObject {
		[key: string]: any;
	}

	interface ActiveXObjectConstructor {
		new (progId: string): ActiveXObject;
	}

	interface Window {
		ActiveXObject?: ActiveXObjectConstructor;
	}

	var ActiveXObject: ActiveXObjectConstructor | undefined;

	interface CSSStyleDeclaration {
		inset?: string;
	}

	interface CSSStyleProperties {
		msTransform?: string;
	}

	interface ChildNode {
		remove?(): void;
	}
}
