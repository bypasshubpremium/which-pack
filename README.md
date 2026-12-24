# Which pack

For standing in a shop with two sizes of the same thing and no quick way to tell which costs less.

Live: https://bypasshubpremium.github.io/which-pack/

Type the price, how much is in each pack and, for multipacks, how many there are (6 × 330 ml). The page shows the cheapest price per kilo, litre or piece, and how much more the others cost in percent. For a 3 for 2 offer, put 3 in "Take" and 2 in "Pay for". Second pack half price is take 2, pay for 1.5.

Numbers can be written as `1.234,56` or `1,234.56`. An entry such as `1,500` could mean two things, so the page says how it read it: as one and a half for kg and l, and as fifteen hundred for prices, g, ml and pieces.

The currency box is only a label. Nothing is converted.

## Running it

    python -m http.server

Then open http://localhost:8000/. It has to be served: opening `index.html` as a file does not work.

## Tests

    npm test

No build and no dependencies. The tests run the logic in Node and read the page's source; they do not click through the page.

## What it does not do

- It does not compare weight with volume, or either with pieces. A litre and a kilo are different measures.
- No ounces, pounds or pints.
- It knows nothing about quality, how much you will use, or what goes off before you finish it.
- Offers that are not "take N, pay for M" have to be typed as the price you would really pay.
- Nothing is saved. Reloading the page clears it.
