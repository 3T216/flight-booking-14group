const count = (value, fallback) => (value === undefined ? fallback : Number(value));

export const searchController = ({ searchService }) => ({
  async search(req, res) {
    const { from, to, date, returnDate, adults, children, infants } = req.query;
    res.json(await searchService.searchFlights({
      from, to, date, returnDate,
      adults: count(adults, 1), children: count(children, 0), infants: count(infants, 0),
    }));
  },
});
