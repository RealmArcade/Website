/*
 * Realm Code Jam — shared config for /jam/ and /jam/start/.
 *
 * This file is the single source of truth for every external URL and
 * editable string used by the two Code Jam pages.
 *
 * Values that start with REPLACE_ME are placeholders for the owner to fill.
 * Tutorial video links fall back to the Realm YouTube channel until filled.
 */
window.REALM_JAM_CONFIG = {
  pages: {
    start: "/jam/start/"
  },

  links: {
    // Realm on Steam (wishlist / full game)
    steamApp: "https://store.steampowered.com/app/5372260/",
    // Realm Demo on Steam (free demo, app 5537420)
    steamDemo: "https://store.steampowered.com/app/5537420/",
    youtubeChannel: "https://www.youtube.com/@Realm-Game",
    discordInvite: "https://discord.realm-game.com",
    steamWidget: "https://store.steampowered.com/widget/5372260/"
  },

  // UTM parameters added to Steam demo deep links on the Code Jam pages.
  steamUtm: {
    utm_source: "realm_site",
    utm_medium: "jam",
    utm_campaign: "code_jam"
  },

  // Video URLs per role. Replace every REPLACE_ME value with a YouTube URL.
  videos: {
    intro: {
      title: "Realm gameplay video",
      url: "https://youtu.be/C8BISUKnB2A",
      embedUrl: "https://www.youtube.com/embed/C8BISUKnB2A"
    },
    tutorials: {
      artist: [
        {
          title: "Artist tutorial: terrain and props",
          url: "REPLACE_ME_ARTIST_TERRAIN_PROPS_TUTORIAL_URL"
        }
      ],
      coder: [
        {
          title: "Coder tutorial: editor and scripting basics",
          url: "REPLACE_ME_CODER_EDITOR_SCRIPTING_BASICS_TUTORIAL_URL"
        }
      ],
      designer: [
        {
          title: "Designer tutorial: design a fun map",
          url: "REPLACE_ME_DESIGNER_FUN_MAP_TUTORIAL_URL"
        },
        {
          title: "Realm gameplay video",
          url: "https://youtu.be/C8BISUKnB2A"
        }
      ]
    }
  },

  // Sender.net (same account already used on the site).
  // In Sender, create a form for Code Jam and connect it to the Code Jam group
  // or list. Then fill:
  //   formId    = the form hash ID (not a full URL), e.g. "a1b2c3d4e5f6"
  //   listOrTag = the Code Jam group or tag name (sent as the code_jam_tag field)
  // Sign-ups POST to the Sender form endpoint below, so the Sender newsletter
  // popup script is not loaded on Code Jam pages.
  sender: {
    formId: "REPLACE_ME_CODE_JAM_SENDER_FORM_ID",
    listOrTag: "REPLACE_ME_CODE_JAM_LIST_OR_TAG",
    submitEndpoint: "https://stats.sender.net/forms/{formId}/subscribe"
  },

  // Versioned localStorage keys.
  storage: {
    progressKey: "realm_jam_progress_v1",
    utmKey: "realm_jam_utm_v1"
  },

  share: {
    url: "http://realm-game.com/jam/",
    title: "Realm Code Jam",
    text: "Join the Realm Code Jam. Pick a role, do the prep, and build a custom map with a team."
  },

  roleLabels: {
    artist: "Artist",
    coder: "Coder",
    designer: "Designer"
  },

  copy: {
    urgencyLine:
      "The next Code Jam is starting soon. If you can start this week, join now. If your time is limited, start your prep now and you will be ready for the next one.",
    offerLine:
      "Join the Realm Code Jam. Build a custom map for a free, open-source RTS. Pick a role: Artist, Coder, or Designer. No experience needed.",
    playerExitLanding: "Just here to play? Get the demo on Steam",
    playerExitStart: "Just want to play? Get the demo on Steam",
    signupNote:
      "Your email is only for Code Jam reminders and your prep checklist.",
    doneLine:
      "You are ready. Monitor the find-a-team channel for a team channel invite, or ask the mods for an assignment."
  }
};
