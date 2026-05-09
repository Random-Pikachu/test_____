const Trip = require('../models/Trip');
const User = require('../models/User');

function sendError(res, error) {
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: Object.values(error.errors).map((item) => item.message).join(', '),
    });
  }

  if (error.name === 'CastError') {
    return res.status(400).json({ success: false, message: 'Invalid id format' });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: 'Internal server error' });
}

function canAccessTrip(trip, userId) {
  return (
    trip.createdBy.toString() === userId.toString() ||
    trip.participants.some((participant) => participant.user?.toString() === userId.toString())
  );
}

async function getAuthorizedTrip(tripId, userId) {
  const trip = await Trip.findById(tripId);
  if (!trip) return null;
  return canAccessTrip(trip, userId) ? trip : false;
}

async function createTrip(req, res, next) {
  try {
    const { title, description, totalAmount = 0, currency = 'INR', participants = [] } = req.body;
    const creatorParticipant = {
      user: req.user._id,
      name: req.user.name,
      email: req.user.email,
    };

    const trip = await Trip.create({
      title,
      description,
      totalAmount,
      currency,
      createdBy: req.user._id,
      participants: [creatorParticipant, ...participants],
    });

    return res.status(201).json({ success: true, message: 'Trip created', trip });
  } catch (error) {
    return sendError(res, error);
  }
}

async function getTrips(req, res, next) {
  try {
    const trips = await Trip.find({
      $or: [{ createdBy: req.user._id }, { 'participants.user': req.user._id }],
    })
      .populate('createdBy', 'name email')
      .populate('participants.user', 'name email')
      .sort({ createdAt: -1 });

    return res.json({ success: true, count: trips.length, trips });
  } catch (error) {
    return sendError(res, error);
  }
}

async function getTripById(req, res, next) {
  try {
    const trip = await Trip.findById(req.params.tripId)
      .populate('createdBy', 'name email')
      .populate('participants.user', 'name email');

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (!canAccessTrip(trip, req.user._id)) {
      return res.status(403).json({ success: false, message: 'You do not have access to this trip' });
    }

    return res.json({ success: true, trip });
  } catch (error) {
    return sendError(res, error);
  }
}

async function updateTrip(req, res, next) {
  try {
    const trip = await Trip.findById(req.params.tripId);

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (trip.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the creator can update this trip' });
    }

    const allowedFields = ['title', 'description', 'totalAmount', 'currency'];
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) trip[field] = req.body[field];
    });

    await trip.save();
    return res.json({ success: true, message: 'Trip updated', trip });
  } catch (error) {
    return sendError(res, error);
  }
}

async function deleteTrip(req, res, next) {
  try {
    const trip = await Trip.findById(req.params.tripId);

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (trip.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the creator can delete this trip' });
    }

    await trip.deleteOne();
    return res.json({ success: true, message: 'Trip deleted' });
  } catch (error) {
    return sendError(res, error);
  }
}

async function addParticipant(req, res, next) {
  try {
    const trip = await Trip.findById(req.params.tripId);

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (trip.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the creator can add participants' });
    }

    const { userId, name, email } = req.body;
    let participant = { name, email };

    if (userId) {
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User participant not found' });
      }

      const alreadyAdded = trip.participants.some((item) => item.user?.toString() === user._id.toString());
      if (alreadyAdded) {
        return res.status(409).json({ success: false, message: 'Participant already exists in this trip' });
      }

      participant = { user: user._id, name: user.name, email: user.email };
    }

    trip.participants.push(participant);
    await trip.save();

    return res.status(201).json({ success: true, message: 'Participant added', trip });
  } catch (error) {
    return sendError(res, error);
  }
}

async function removeParticipant(req, res, next) {
  try {
    const trip = await Trip.findById(req.params.tripId);

    if (!trip) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (trip.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the creator can remove participants' });
    }

    const participant = trip.participants.id(req.params.participantId);
    if (!participant) {
      return res.status(404).json({ success: false, message: 'Participant not found' });
    }

    if (participant.user?.toString() === trip.createdBy.toString()) {
      return res.status(400).json({ success: false, message: 'Trip creator cannot be removed from participants' });
    }

    participant.deleteOne();
    await trip.save();

    return res.json({ success: true, message: 'Participant removed', trip });
  } catch (error) {
    return sendError(res, error);
  }
}

async function setTotalAmount(req, res, next) {
  try {
    const trip = await getAuthorizedTrip(req.params.tripId, req.user._id);

    if (trip === null) {
      return res.status(404).json({ success: false, message: 'Trip not found' });
    }

    if (trip === false) {
      return res.status(403).json({ success: false, message: 'You do not have access to this trip' });
    }

    const { totalAmount } = req.body;
    if (totalAmount === undefined || Number(totalAmount) < 0) {
      return res.status(400).json({ success: false, message: 'A valid totalAmount is required' });
    }

    trip.totalAmount = totalAmount;
    await trip.save();

    return res.json({
      success: true,
      message: 'Trip amount split equally',
      split: {
        totalAmount: trip.totalAmount,
        participantCount: trip.participants.length,
        sharePerParticipant: trip.participants[0]?.shareAmount || 0,
      },
      trip,
    });
  } catch (error) {
    return sendError(res, error);
  }
}

module.exports = {
  createTrip,
  getTrips,
  getTripById,
  updateTrip,
  deleteTrip,
  addParticipant,
  removeParticipant,
  setTotalAmount,
};
