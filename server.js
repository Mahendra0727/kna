require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const Event = require("./Models/Event");
const Show = require("./Models/Show");
const Booking = require("./Models/Booking");

const app = express();
app.use(cors());

app.use(express.json());

mongoose
  .connect(process.env.Mongo_URI, { dbName: "Kna" })
  .then(() => console.log("MongoDb connected"))
  .catch((err) => console.error("Mongo error", err));

app.get("/", (req, res) => {
  res.json({ ok: true });
});

app.get("/api/events", async (req, res) => {
  try {
    const events = await Event.find({ isActive: true }).sort({ createdAt: -1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ message: "Error fetching events" });
  }
});

app.get("/api/events/:eventId", async (req, res) => {
  try {
    const events = await Event.findById(req.params.eventId);

    const shows = await Show.find({ events: events._id }).sort({
      startDateTime: 1,
    });
    res.json({ events, shows });
  } catch (error) {
    res.status(500).json({ message: "Error fetching events" });
  }
});

app.get("/api/shows/:showId/seats", async (req, res) => {
  try {
    const shows = await Show.findById(req.params.showId);
    res.json({
      showId: shows._id,
      totalRows: shows.totalRows,
      occupiedSeats: shows.occupiedSeats,
    });
  } catch (error) {
    res.status(500).json({ message: "Error fetching events" });
  }
});

function generateSeatId(rowIndex, colIndex) {
  const rowLetter = String.fromCharCode(65 + rowIndex);
  return `${rowLetter}${colIndex + 1}`;
}

app.post("/api/bookings", async (req, res) => {
  try {
    const { userId, showId, seats } = req.body;

    // ✅ Proper validation
    if (!userId || !showId || !Array.isArray(seats) || seats.length === 0) {
      return res.status(400).json({
        message: "userId, showId and seats are required",
      });
    }

    // ✅ Fetch show
    const show = await Show.findById(showId);
    if (!show) {
      return res.status(404).json({ message: "Show not found" });
    }

    // ✅ Check already booked seats
    const alreadyBooked = seats.filter((seat) =>
      show.occupiedSeats.includes(seat)
    );

    if (alreadyBooked.length > 0) {
      return res.status(409).json({
        message: `Seats already booked: ${alreadyBooked.join(", ")}`,
      });
    }

    // ✅ Update seats
    show.occupiedSeats.push(...seats);
    await show.save();

    // ✅ Calculate amount
    const amount = seats.length * show.price;

    // ✅ Create booking
    const booking = await Booking.create({
      user: userId,
      show: showId,
      seats,
      amount,
      status: "Confirmed",
    });

    res.status(201).json({
      message: "Booking Successful",
      booking,
    });
  } catch (error) {
    console.error("Booking Error:", error);
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/events", async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Event name is required" });
    }

    const event = await Event.create({
      name,
      isActive: true,
    });

    res.status(201).json(event);
  } catch (error) {
    console.error("Add Event Error:", error);
    res.status(500).json({ message: error.message });
  }
});

app.post("/api/shows", async (req, res) => {
  try {
    const { eventId, startDateTime, totalRows, price } = req.body;

    if (!eventId || !startDateTime || !totalRows || !price) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    const show = await Show.create({
      events: eventId,
      startDateTime,
      totalRows,
      price,
      occupiedSeats: [],
    });

    res.status(201).json(show);
  } catch (error) {
    console.error("Add Show Error:", error);
    res.status(500).json({ message: error.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Serve running on port  ${PORT}`));
