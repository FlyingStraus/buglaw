/* BugLaw site settings — the only file you need to edit to plug things in. */
window.BUGLAW_CONFIG = {
  // The scroll animation (the figure turns, lifts the book, opens it).
  // type: 'placeholder' (now) | 'video' (one mp4) | 'frames' (an image sequence, smoothest)
  media: {
    type: 'frames',
    video: 'assets/scroll.mp4',
    frames: { path: 'assets/frames/frame-', ext: '.jpg', count: 120, pad: 4 } // frame-0001.jpg ... frame-0120.jpg (cut from Man_opening_blank_book_fab4086c.mp4, Veo 3.1 Lite, 2026-12-02)
  },

  // Optional pictures. Leave '' to use the drawn (CSS) book and seal.
  bookImage: '',      // e.g. 'assets/book-open.png'   (frame-5: open book close-up, blank pages)
  sealedImage: '',    // e.g. 'assets/book-sealed.png' (frame-6: closed book with the wax seal)

  // Where the form goes. Leave both '' for demo mode (nothing is sent; the page says so).
  form: {
    endpoint: 'https://buglaw-cases.buglaw.workers.dev',     // the Cloudflare Worker URL (README: "Get cases in Telegram"); cases arrive in your Telegram
    telegram: 'Straus_fm', // without an endpoint, or if it fails: the visitor's Telegram opens a chat with you, case typed in
    email: ''         // or an address: the visitor's email app opens with the case filled in
  },

  // Lines shown over the animation, by scroll position (0 = top, 1 = end of the animation).
  captions: [
    { from: 0.00, to: 0.18, kind: 'hero' },
    { from: 0.24, to: 0.46, kind: 'line', text: 'Every report deserves a fair trial.' },
    { from: 0.52, to: 0.74, kind: 'line', text: 'CASE No. ____' }
  ]
};
