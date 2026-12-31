Ple like uh make the build script not copy log files and other gitignored shit

how bout a settings object like flags but settings same system tho gettrs and setters hat then let you change the setting yarww setters settings

```js
const settings = {
	general: {

	},
	advanced: {

	},
	flags: {

	}
};
```

ooo yeahhh hand then these become tabs on the sizede adn tin that is then te properties to change or even subtabs so the side the first level of the obj become tabs then iit can be a setting or another subtab wihc is then like in ios o rwindows a thing that can collapese OR a button to another screen yeah!!!

Ihave tominimiz theCSS as well is ther likke css andhtml minifier for thedistbuilds and remove unnecessary old css and aslso h 

I hav to add uh things yeah things I need either a script loading config for apps to like register an handler for like uh catching drag oh wait I already have a window messenger system I can do a state report over teh windowmessenger system i cant do t any other way cuz it needs the data from t he live app anyways so yeah ill reuse the window meeseenger which already has a systemm yay nice\\

and jus like settings i need there t b a object or extensions that generates the  same ui ilelmme d that firt yeah! I can put a class o  n the parent that tells what type of list it is then just slap oon a raw htlml 7 list element and have it apply my ui design!!

I think the messageReceived callback needs to be moved wosoemwher welse cuz like lvosmobile needs it to donnit maybeid

make loadr inject polies?

Notification  system on the os object. I want to be able to make push notifs with icon title and  description (all optionals or so except title maybe), a notification history with the time and notification data object whcih is the title and descr and stuff, I want the default ddesing to kinda look like win10 or 8, just a notif that shows up flying in from bottom right corner, flies in, has a close button, if you click on it a callback is called which is then an onClick on the same data object, just like how the data objects for constructing UI of files and other UI elements is organized!!!

TODO: the files app shouls share the folder view styles with desktop

TODO: the uh the uh wextension frameowrk should have a function for th ewindow createion that only calls once when the window is constructed not each launch of rinjecting shit into window ok for everything really cuz it's doing duplicate handlers now...

some apps they are blank pages they are black text and not theme aware. I should only allow apps that explicitly report having theme changing or wanthing transparency having actual no background behind otherwise default whtie background


stop the webhHID promptin every music app launch

stop the audio playing when app is closed

fix the lanchpad better. 

make minimize alctually work

.DS_Store support for macos drives support the icon arragmenetn!!! and maybe also exporting as a zip file or so that is macos supportive and I need timestamps in my filesystems!!


File sapp i want the list view to be a details view and it must be way more compact than whateer it is now

thre must be a grid freeform and a grid aligned view I would say, so that icons can be in a grid but sorted . or in a grid an free like positioned? idk yet about that, the list details view is a must.

files need timestamps. 

i need a virtual filesystem to control stuff like on linux, I need a virtual fs that represents localstorage? a foldar where filenames are the key names in localstorage and the contents are just alike a file? can i detect if a localstorage value is json paarseable and if so make it a json file extension  to it? otherwise .txt? hmm..

drawing app using html canvas + pen input spport and image saving to the OS or downloading OS needs a download function for files and file export, and bring bac the physical folder mounting

pixelated render support for the canvas to get pixel art. liek in mspaint

store wallpaper in virtual lfs not in custom storage

os functions that get the open apps for the taskbar should be reused to build an alt tab feature, I can do windows style like transparency on inactive windows and stuff.

visual viewport api detecting to stop the pages like stop expose and spaces from activating whenzooming in

pwa integration enhancements, try loading manifest and parse it, and LVOS special integrations maybe, maybe see how to get custom titlebar working as well?

page frefresh, the uh the uh file exploerer must saave it's state i want a mac os style state saving in json files in the filesystem so that on boot the OS can send to the apps restore session info and on  shutdown it cn collect and store this daata or apps can tell it to save the state whilw working in case crash or so


more icons for more apps svgs if possibel i need a nice icon pack for my icons and my app icons.

I wanna be able to mount folders again in the files app. basic crud ops on files
 a recycle bin for files to go into before actual deletaion.

 folder odwnloding otption.

 the file selecton I mean like I want a filesystem driver for the browesr api that lets me pick a folder on disk and it can ask permission to tuse that and then it basically assings a physical folder to the browser ot enumerate it'se files in therea nd elt the website edit the files in there i want the  web OS to have a mount button in files app that lets me mount a new file ssytem to a location including one locally on disk so that I can assing an actoual folder on my PC to a virtuall accesisble folter in the web os and the driver can translate it to whatever the web OS needs.


the web OS filesystem would also want more metadata about the files, like precise timestamps with ceation edit access dates and stuff. the details view must show these in columns as wel.

3e Each desktop can have it's own like set of open tabs right? so on the taskbar ta laeast th taskbar can filter what apps are open to only be showing the windws that are present and open on that desktop


I want an alt tab menu that lets me cycle betewen open tabs.

Searhc feature for the start menu.

can the start menu hve a power button that lets you reboot aka just refresh the page?

clock app can be turned into an actual clock. Clicking the clock on taskbar can open the clock app.

I want date view for the clock on the ttaskbar so it can also whos show the curreent date not just the time. 

the currently focused tab i mean currently focused app should show in the taskbar with an underline or anything to indicate what app is focused on. 

Minimize button should be added, currently the minimize button is the popout button, a new button must be added which as click action does the popup feature, the minimize button must actually minimize the app so it stays in the taskbar visible but hides on sfcreen.

I want a view transiton animation to happen when opening an image file, so that the image of the thumbnail (yes I want image files to have thumbail previews) the file manager app should have a preview handler API. Opening an image file with the images app shoudl trigger a fview transition so that the image thumbnail image enlargens into the photos app with a custom open ainimation.


I want a quck look alternative, so when a file si selected and space presesd, a window pops up like not like any window but a custm thing, white frosted blur background, it uses the preview handler api same api as the file manager uses but it can load a bigger version of the previews, animates on opneing (with view transition api? yes). opening an image from the quick look window (it needs an open file button at th top and a close button) launches the app with the file's launch ahandler using the function for that that already eists for hte file manager.

I wan a ssearch/spotlight alternative with alt space or something that lets you search through system wide files and apps and stuff. 

having multiple files selected in file manager, when dragging around, all the selected items must be dragged together and moved together at the same time as a gorup. 

file copying and pasting


i want a terminal app. but skip this for now till I have more ideas on this.

ES5 -> ES6 compilation into a folder to test if the ES6 compile works staticall. Then it can be compiled from ES6 to .br or .gz versions and hopefully that produces an even smaler output for modern brwozers!

it would be nice if clicking on the taskbar would bring the clicked app window to the top of the window stackup
cause if you have something else fullscreened it just opens it in the background

magnifying glass app that uses th e html n canvas api trick then zooms in on anaread in a window so that window shows teh page zoomed in! it can also add graphics effects like invert colours or so :3 either with css or a shdader.

wordle game would be funcan I embed th one from new york times or whatever

I should get back to that long running idea of fetching html from an app and injecting it inline to give apps an unsandboxed environment (if trusted) which would help wallpapers for example be able to capture mouse events together with the desktop folder view so that they can haave mouse move + click go to wallpaper if not on a file!

I wanna make it so that mouse moves go through the wallpaper and add like the raw app loading thing I was wanting to make for a while
and while I'm at it I can also make clicks on the dekstp actually route to the wallpaper apps if they sign up for the events and if the click isn't on a file on the desktop or an app
and when that's done imma add music app API so that the wallpaper can capture the music app's streams and processed visualizer data, and it goes through the VulpAPI into the wallpaper and the wallpaper will react to the music app
and with the raw unsandboxed app loading feature imma try to add, I can get even tighter integration features, even cross origin integration features
so that third party devs can make wallpaper apps that do all the fancy stuff, and their page can be loaded unsandboxed and get access to everything
and then I need an app store thing where the apps can be put up on and installed from and be marked as eligible to run unsandboxed for security


make minimizing actually ork, and pop out is a 4th button/5th button with tweaker, and ppop our or pop out can be a right click option, and not all apps can pop out, like files shouldnt'eb able to apps that rely on the OS to function sholdn't idk if I can shoudl make files work without the OS if I can make the loader inject the depenedencies ioutside of OS contexti t can techncialyl do it and then you can rbwoser files in a new window or tb would be honestly so cool

taskbar abilitiy to be on any side of the screen
and also awwaa h apps should open on th currently open desktop not on the frst one, actiev desktop is the target desktop tp launch on. and i forgot what else there was

make settings app preview awllpapers before applying I'll just want a preview window in the top to not lag too much right? and yeah I alsow ant a sreensaver thing so it must be a ui compiler thing library funciton that can be reused for the screensaver picker as well in tsettings


music cake visiluazier seems to crfrees after like idk how long it just hanges idk why\
remove dock area i will jsut make a  it a taksbar and a moder modern mac os doc I can do reflections wih the new canvas html in canvas apis real reflections and remvoe the trickerly logoc remnants

find my other good ideas I forgto wehre I wrote themd ang it


uhm unique wallpaper n each desktop yeah


Workspacese - store the arrangements of everything to the VFS as a json file. allow switching between them. settings + windows are stored.

In-OS App SDK with monaco and typescript language server!

ooh shared desktops through LAN omg imagine having shared desktop and being able to see each other's mice over IP or LAN!yesss and the window moves and stuff can reuse the exteising broadcasting infrastructure! just broatcast mouse ptrs as well!

I can also do windows style like embedding of uh apps in a folder like IShellView I can have interface syste like that like COM

A taskmanager that can show what apps are open and stuff wsttas baout the website!/
and a trash folder thing feat

And of course a BIG feature is the QuickLook API