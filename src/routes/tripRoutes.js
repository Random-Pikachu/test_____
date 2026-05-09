const express = require('express');
const auth = require('../middleware/auth');
const {
  createTrip,
  getTrips,
  getTripById,
  updateTrip,
  deleteTrip,
  addParticipant,
  removeParticipant,
  setTotalAmount,
} = require('../controllers/tripController');

const router = express.Router();

router.use(auth);

router.route('/').post(createTrip).get(getTrips);
router.route('/:tripId').get(getTripById).patch(updateTrip).delete(deleteTrip);
router.post('/:tripId/participants', addParticipant);
router.delete('/:tripId/participants/:participantId', removeParticipant);
router.patch('/:tripId/amount', setTotalAmount);

module.exports = router;
