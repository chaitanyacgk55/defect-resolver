# S/4HANA Public Cloud Defect Resolver

Version 6.0.0, built 2026-12-18.
Accenture Confidential - authorised internal use only.

The Defect Resolver resolves SAP S/4HANA Public Cloud defects. Paste a ticket and it
asks for any missing details, checks the fixes already confirmed for the same issue,
decides what the ticket really is (defect, configuration gap, master data,
authorisation, change request and so on) and who should own it, and gives
step-by-step instructions in Fiori apps, with App IDs. It never suggests SAP GUI
transactions.


## Quick start

1. You need a company Claude account and internet access. There is nothing to
   install: Node.js 24.24.0 and a portable VS Code 1.151.0 come in `package`.
2. Right-click the zip > Properties > tick Unblock (if shown) > OK. Then right-click
   it > Extract All, to a folder that OneDrive does not sync, for example
   `C:\Users\<your id>\DefectResolver`.
3. Open the `S4HPC_Defect_Resolver` folder you extracted and double-click
   `Start-Defect-Resolver.bat`. If Windows says "Windows protected your PC", click
   More info > Run anyway.
4. The first time, if your PC has no Claude Code, it sets up the portable VS Code
   with the Claude Code extension (a few minutes, about 1 GB of disk) and opens it.
   Click the Claude Code icon in its side bar and sign in with your company Claude
   account. If you already have Claude Code in VS Code, it uses that instead.
5. Edge opens the Defect Resolver at http://127.0.0.1:8787/. Keep the black window
   open while you work, and close it when you are done. If the page says Claude Code
   is not signed in, sign in as in step 4, then click "I've signed in - check again".

The user guide, `docs\Defect-Resolver-User-Guide.pdf`, explains every screen.
The demo video, `docs\Defect-Resolver-Demo.mp4`, shows a full run.


## What is in this folder

    S4HPC_Defect_Resolver\
      README.md                            This file
      Start-Defect-Resolver.bat            Start here: opens the Defect Resolver in Edge
      docs\
        Defect-Resolver-User-Guide.pdf     The user guide, with screenshots
        Defect-Resolver-Demo.mp4           Demo video
        TESTER-GUIDE.txt                   Test scenarios, data rules, troubleshooting
        TEST-FEEDBACK.csv                  Feedback sheet: one row per ticket
      package\
        node\                              Node.js 24.24.0, which runs the Defect Resolver
        vscode\                            Portable VS Code 1.151.0, set up on first start if needed
        Open-VS-Code.bat                   Opens that VS Code, to sign in to Claude Code
        Install-Defect-Resolver.bat        Optional: use it inside Claude Code or Claude Desktop
        Uninstall-Defect-Resolver.bat      Removes it from Claude; keeps what it learned
        s4hana-defect-resolver-6.0.0.mcpb  Claude Desktop extension: double-click to install
        manifest.json                      Version, build date, and each file's size and SHA-256
      defect-resolver\                     The application. You don't need to open it.

Keep the folders together, and keep the folder where you extracted it. Node.js (MIT
licence, `package\node\LICENSE`) and VS Code (Microsoft licence, inside its zip) are
included unchanged from nodejs.org and code.visualstudio.com.


## Use it inside Claude (optional)

Double-click `package\Install-Defect-Resolver.bat`, then restart Claude Desktop (quit
it from the icon by the clock) or start a new Claude Code session. Then ask in a chat:
`Resolve: Invoice won't post`. For Claude Desktop you can instead double-click the
`.mcpb` file in `package` and choose Install. Use the `.mcpb` or the installer, not both.


## Your data

- The Edge page runs only on your PC (127.0.0.1).
- Client values (company codes, G/L accounts, document numbers, user IDs, emails,
  tenant URLs and similar) are masked before anything is stored or sent to Claude.
  Names of people and companies are not recognised, so leave them out of tickets.
- Use only your company Claude account, never a personal one.
- What it learns is kept in `C:\Users\<your id>\.s4hana-defect-resolver`. That folder
  stays when you update or uninstall.


## Update or remove

- New version: close the black window, extract the new zip to a new folder, run its
  `package\Install-Defect-Resolver.bat` if you use Claude, then delete the old folder.
- Remove: close the black window and VS Code, run `package\Uninstall-Defect-Resolver.bat`
  if you installed it in Claude, then delete the folder. To also remove the portable
  VS Code and what the Defect Resolver learned, delete
  `C:\Users\<your id>\.s4hana-defect-resolver`.


## Help and feedback

Troubleshooting is in the user guide and at the end of `docs\TESTER-GUIDE.txt`. Fill in
`docs\TEST-FEEDBACK.csv`, one row per ticket, and send it to whoever sent you this
package, with screenshots where they help. If something fails, send the text of the
black window too.
