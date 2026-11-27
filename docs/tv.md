# TV setup

## Fullscreen browser

Run `npm start` on the computer connected to the TV and open the dashboard in a fullscreen browser. The server binds to loopback by default. To open it from another device on a trusted home network, run `HOST=0.0.0.0 npm start` and visit the computer's LAN address on port 8080. Any device that can reach this server can read the served snapshot. Host a build behind your own access controls if you need remote access.

## Samsung Tizen package

1. Install Tizen Studio, the Samsung TV Extension, and the Samsung Certificate Extension. Enable Developer Mode on your TV, use Device Manager to connect, and create a signing profile for your device. [Samsung development setup](https://developer.samsung.com/smarttv/develop/faq/tizen-studio.html?device=htv)
2. Set up `config.local.js` before building. Use a Sheets feed or an absolute HTTP(S) JSON URL the TV can reach. For a JSON feed, add an `<access origin="https://your-feed-host.example"/>` entry to `app/config.xml` with your endpoint's origin, including the port if needed. The endpoint must allow the displayed app to read the JSON with CORS.
3. Package the built files with your certificate profile. Use the same author certificate for future updates.

   ```sh
   npm run build
   mkdir -p packages
   tizen package -t wgt -s YOUR_PROFILE -o "$PWD/packages" -- "$PWD/dist"
   sdb devices
   tizen install -n 'Indie Dev Jarvis.wgt' -t YOUR_TV_NAME -- "$PWD/packages"
   tizen run -p IndieJarv1 -t YOUR_TV_NAME
   ```

   Use the filename printed by `tizen package` if the SDK chooses another one. [Samsung CLI reference](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html?device=signage)

4. Open **Indie Dev Jarvis** from Apps. The menu works with Enter and the arrows. Up enters Call or advances its current photo. Back returns to Call from Focus or Studio.

The package targets Tizen 5.0 or later. Before you install it for the first time, change the `tizen:application` ID and package in `config.xml` to your own. The package is 10 letters or digits and the ID starts with it. A browser is useful for checking the layout before signing. The build bundles configuration and demo assets. Live snapshots and signing credentials live outside the package.
