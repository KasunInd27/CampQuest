import mongoose from "mongoose";

export const connectDB = async () => {
    await mongoose.connect('***REMOVED***').then(()=>console.log("DB Connected"));
}
2