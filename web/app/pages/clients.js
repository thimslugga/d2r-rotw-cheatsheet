// The programs that run the game: Battle.net ports, and moving characters to Steam.

import { esc, main } from '../dom.js';
import { link, row, section, table } from '../html.js';

const WINDOWS_FOLDER = 'C:\\Users\\username\\Saved Games\\Diablo II Resurrected';
const PROTON_FOLDER =
  'steamapps/compatdata/2536520/pfx/drive_c/users/steamuser/Saved Games/Diablo II Resurrected/';

const FOLDERS = [
  ['Windows, Battle.net and Steam', WINDOWS_FOLDER],
  ['Steam Deck and Linux, Steam', '~/.local/share/Steam/' + PROTON_FOLDER],
  ['Linux, Steam from a Debian or Ubuntu package', '~/.steam/debian-installation/' + PROTON_FOLDER],
];
const FILES = [
  ['Name.d2s', 'The character: stats, items and quests. You need this one.'],
  ['SharedStashSoftCoreV2.d2i', 'The shared stash. Hardcore characters have their own.'],
  ['Name.key', 'Key bindings of the character.'],
  ['Name.ctl', 'Controller layout of the character.'],
  ['Name.map, Name.ma0', 'The parts of the map you have explored.'],
  ['Custom.key', 'Your own key bindings.'],
  ['Lootfilter.json', 'Your loot filters.'],
];

const code = (text) => `<code>${esc(text)}</code>`;

const SAME_PC = `<p>There is nothing to copy. On Windows both versions use the same save folder, wherever the game is installed. Install the Steam version and start it, and your offline characters are there.</p>`;

const OTHER_PC = `<ol>
  <li>Close the game on both computers.</li>
  <li>Open the save folder of the Battle.net version.</li>
  <li>Copy the files of your characters and the shared stash.</li>
  <li>Start the Steam version once, so that it makes its save folder, and close it again.</li>
  <li>Paste the files into that folder. If it already has characters or a stash, make a copy of it first, because files with the same name are replaced.</li>
  <li>Start the game and look under the Offline tab on the right.</li>
</ol>`;

const ONLINE = `<p>Online characters are on Blizzard's servers, so no files need to move. Sign in to the same Battle.net account when the Steam version asks for it, and they show up under the Online tab.</p>`;

const LINUX = `<p>Steam keeps the Windows folders of each game in a place of its own. The Battle.net version is not in there, so its saves do not show up by themselves. They are in the folder of the program you run it with, such as Heroic or Lutris.</p>`;

const PORTS = [
  ['TCP', '1119'],
  ['UDP', '1119, 6120'],
];

export function battlenetPage() {
  main.innerHTML = `<h1>Battle.net</h1><p>The ports Diablo II: Resurrected uses on PC, and how to forward them on your router. Try this when you cannot connect, or lose the connection often.</p>
    <h2>Ports</h2>${table(
      ['Protocol', 'Ports'],
      PORTS.map(([protocol, ports]) => row([protocol, code(ports)])),
    )}
    <h2>Set it up</h2><ol>
      <li><b>Give your PC a fixed local IP address.</b> Reserve one in the DHCP settings of your router, or set it in the network settings of Windows. Otherwise the address can change, and the rules then point to the wrong device.</li>
      <li><b>Open the page of your router.</b> Its address is your default gateway. In Windows, run <code>ipconfig</code> in a terminal to see it. Look for Port Forwarding, Virtual Servers or NAT.</li>
      <li><b>Add the rules.</b> Point each port to the local IP address of your PC, with the protocol from the table. Port 1119 needs both TCP and UDP.</li>
      <li><b>Check the firewall.</b> In Windows, allow <code>D2R.exe</code> on the networks you use, and the loader if you start the game with one for mods.</li>
    </ol>
    <p>To use your characters in the Steam version, see <a href="#steam">Steam</a>.</p>`;
}

export function steamPage() {
  main.innerHTML = `<h1>Steam</h1><p>How to use your Battle.net characters in the Steam version of Diablo II: Resurrected. This also works for the Infernal Edition.</p>
    <div class="cols two">
      ${section('Offline, on the same PC', SAME_PC)}
      ${section('Online characters', ONLINE)}
      ${section('Offline, to another computer', OTHER_PC)}
      ${section('Steam Deck and Linux', LINUX)}
    </div>
    <h2>Save folders</h2>${table(
      ['System', 'Folder'],
      FOLDERS.map(([system, folder]) => row([esc(system), code(folder)])),
      true,
    )}<p>Replace <code>username</code> with your Windows user name. You can paste <code>%USERPROFILE%\\Saved Games\\Diablo II Resurrected</code> into the address bar of File Explorer to open the folder.</p>
    <h2>Files</h2><p>Name stands for the name of your character.</p>${table(
      ['File', 'What it holds'],
      FILES.map(([file, holds]) => row([code(file), esc(holds)])),
    )}
    <h2>Before you play</h2><ul>
      <li>Steam does not keep offline characters in its cloud, according to players. Back up the save folder yourself.</li>
      <li>A character from before Reign of the Warlock stays a Lord of Destruction character until you convert it with the button on the character screen. Move what you want from the old shared stash into its inventory first, because the stash does not come along.</li>
    </ul>
    <p class="dim">Based on ${link('https://steamcommunity.com/sharedfiles/filedetails/?id=3671937234', "Von Gunter Severloh's Steam guide")} and its comments, and on ${link('https://diablo2.io/post4110531.html', 'reports by players on diablo2.io')}.</p>`;
}
