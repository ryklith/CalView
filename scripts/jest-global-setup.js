// Run every unit test as a viewer far from Berlin would: display logic must
// not depend on the browser's time zone. Set here, before Jest starts its
// workers, because a TZ change inside a test sandbox has no effect.
module.exports = () => {
  process.env.TZ = 'America/New_York';
};
