import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    sessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Session",
      required: true,
      index: true,
    },

    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    sources: [
      {
        documentName: String,
        pageNumber: Number,
        section: String,
      },
    ],

    toolsUsed: [String],
  },
  {
    timestamps: true,
  }
);

export const Message = mongoose.model("Message", messageSchema);