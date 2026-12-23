export const authController = ({ customerService }) => ({
  async register(req, res) {
    res.status(201).json(await customerService.registerCustomer(req.body));
  },
  async login(req, res) {
    res.json(await customerService.loginCustomer(req.body.email, req.body.password));
  },
  me(req, res) {
    res.json(req.customer);
  },
});
