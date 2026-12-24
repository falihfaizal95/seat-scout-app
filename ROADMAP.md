# SeatScout roadmap

Rule for everything here: never show an invented price or an invented chance.

## Now

- **Real ticket prices** from a live source, saved over time as price history.
- **Savings vs. chance slider**: pick a max price between "High savings" and
  "Highest chance", with a recommended price. Based on recorded price history.

## Later

1. **Name your price.** Pick a section, quantity and max price; get an alert when
   a ticket hits it. The `PriceAlert` table exists but nothing uses it yet.
   Needs: live prices, email sending (Resend).
2. **"Wait until" deadline.** Event day, 1 day before or 1 week before.
   Extends the slider and the alerts.
3. **Section prices on a seat map.** For example Upper from $35, Lower from $109.
   Needs: listings with sections, and seat map data.
4. **All-in prices and a "no obstructed view" filter.**
   Needs: a source that includes fees and listing notes.

## Not planned

- **Buying tickets for the user.** It means handling cards, refunds and support.
