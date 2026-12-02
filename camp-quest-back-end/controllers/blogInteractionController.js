// controllers/blogInteractionController.js
import BlogRating from '../models/BlogRating.js';
import BlogLike from '../models/BlogLike.js';
import BlogComment from '../models/BlogComment.js';
import BlogPost from '../models/BlogPost.js';
import { asString, parsePagination } from '../middleware/validate.js';

// Fields safe to show the public for a comment (no email, IP or device fingerprint).
const PUBLIC_COMMENT_FIELDS = '_id blogPost name comment status createdAt updatedAt';

const toPublicComment = (comment) => ({
  _id: comment._id,
  blogPost: comment.blogPost,
  name: comment.name,
  comment: comment.comment,
  status: comment.status,
  createdAt: comment.createdAt,
  updatedAt: comment.updatedAt
});

// Helper function to get rating stats
const getRatingStats = async (blogPostId) => {
  const ratings = await BlogRating.find({ blogPost: blogPostId });
  
  if (ratings.length === 0) {
    return {
      averageRating: 0,
      totalRatings: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    };
  }

  const totalRatings = ratings.length;
  const sum = ratings.reduce((acc, r) => acc + r.rating, 0);
  const averageRating = sum / totalRatings;
  
  const ratingDistribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  ratings.forEach(r => {
    ratingDistribution[r.rating]++;
  });

  return {
    averageRating: Number(averageRating.toFixed(1)),
    totalRatings,
    ratingDistribution
  };
};

// ==================== RATINGS ====================

export const addRating = async (req, res) => {
  try {
    const { blogPostId } = req.params;
    const { rating } = req.body;
    
    if (!Number.isInteger(Number(rating)) || rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }

    const blogPost = await BlogPost.findById(blogPostId);
    if (!blogPost) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    const existingRating = await BlogRating.findOneAndUpdate(
      {
        blogPost: blogPostId,
        userIdentifier: req.userIdentifier
      },
      {
        rating,
        ipAddress: req.ipAddress,
        userAgent: req.userAgent
      },
      {
        new: true,
        upsert: true,
        runValidators: true
      }
    );

    const stats = await getRatingStats(blogPostId);

    res.json({
      success: true,
      message: 'Rating submitted successfully',
      rating: { _id: existingRating._id, rating: existingRating.rating },
      stats
    });
  } catch (error) {
    console.error('Error adding rating:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const getUserRating = async (req, res) => {
  try {
    const { blogPostId } = req.params;

    const rating = await BlogRating.findOne({
      blogPost: blogPostId,
      userIdentifier: req.userIdentifier
    });

    res.json({
      success: true,
      rating: rating?.rating || null
    });
  } catch (error) {
    console.error('Error getting user rating:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const getBlogRatingStats = async (req, res) => {
  try {
    const { blogPostId } = req.params;
    const stats = await getRatingStats(blogPostId);

    res.json({
      success: true,
      stats
    });
  } catch (error) {
    console.error('Error getting rating stats:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ==================== LIKES ====================

export const toggleLike = async (req, res) => {
  try {
    const { blogPostId } = req.params;
    
    const blogPost = await BlogPost.findById(blogPostId);
    if (!blogPost) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    const existingLike = await BlogLike.findOne({
      blogPost: blogPostId,
      userIdentifier: req.userIdentifier
    });

    let liked;
    if (existingLike) {
      await BlogLike.deleteOne({ _id: existingLike._id });
      liked = false;
    } else {
      await BlogLike.create({
        blogPost: blogPostId,
        userIdentifier: req.userIdentifier,
        ipAddress: req.ipAddress,
        userAgent: req.userAgent
      });
      liked = true;
    }

    const totalLikes = await BlogLike.countDocuments({ blogPost: blogPostId });

    res.json({
      success: true,
      liked,
      totalLikes,
      message: liked ? 'Post liked successfully' : 'Like removed successfully'
    });
  } catch (error) {
    console.error('Error toggling like:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const getLikeStatus = async (req, res) => {
  try {
    const { blogPostId } = req.params;

    const liked = await BlogLike.exists({
      blogPost: blogPostId,
      userIdentifier: req.userIdentifier
    });

    const totalLikes = await BlogLike.countDocuments({ blogPost: blogPostId });

    res.json({
      success: true,
      liked: !!liked,
      totalLikes
    });
  } catch (error) {
    console.error('Error getting like status:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

// ==================== COMMENTS ====================

export const addComment = async (req, res) => {
  try {
    const { blogPostId } = req.params;
    const name = asString(req.body.name);
    const email = asString(req.body.email);
    const comment = asString(req.body.comment);

    if (!name || !email || !comment) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and comment are required'
      });
    }

    const blogPost = await BlogPost.findById(blogPostId);
    if (!blogPost) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    const newComment = await BlogComment.create({
      blogPost: blogPostId,
      name: name.trim(),
      email: email.trim(),
      comment: comment.trim(),
      userIdentifier: req.userIdentifier,
      ipAddress: req.ipAddress
    });

    res.status(201).json({
      success: true,
      message: 'Comment added successfully',
      comment: toPublicComment(newComment)
    });
  } catch (error) {
    console.error('Error adding comment:', error);
    res.status(400).json({
      success: false,
      message: error.message
    });
  }
};

export const getComments = async (req, res) => {
  try {
    const { blogPostId } = req.params;
    const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 10, maxLimit: 100 });
    const isAdmin = req.user?.role === 'admin';
    const requestedStatus = asString(req.query.status) || 'approved';

    const query = { blogPost: blogPostId };
    if (!isAdmin) {
      // Public visitors only ever see approved comments.
      query.status = 'approved';
    } else if (['approved', 'pending', 'rejected'].includes(requestedStatus)) {
      query.status = requestedStatus;
    }

    const comments = await BlogComment.find(query)
      .select(isAdmin ? '-userIdentifier -ipAddress' : PUBLIC_COMMENT_FIELDS)
      .sort({ createdAt: -1 })
      .limit(limit)
      .skip(skip);

    const total = await BlogComment.countDocuments(query);

    res.json({
      success: true,
      comments,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    console.error('Error getting comments:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await BlogComment.findById(commentId);
    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    await BlogComment.deleteOne({ _id: commentId });

    res.json({
      success: true,
      message: 'Comment deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const updateCommentStatus = async (req, res) => {
  try {
    const { commentId } = req.params;
    const status = asString(req.body.status);

    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    const comment = await BlogComment.findByIdAndUpdate(
      commentId,
      { status },
      { new: true }
    ).select('-userIdentifier -ipAddress');

    if (!comment) {
      return res.status(404).json({
        success: false,
        message: 'Comment not found'
      });
    }

    res.json({
      success: true,
      message: 'Comment status updated',
      comment
    });
  } catch (error) {
    console.error('Error updating comment status:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};

export const getBlogPostStats = async (req, res) => {
  try {
    const { blogPostId } = req.params;

    const blogPost = await BlogPost.findById(blogPostId);
    if (!blogPost) {
      return res.status(404).json({
        success: false,
        message: 'Blog post not found'
      });
    }

    const ratingStats = await getRatingStats(blogPostId);
    const totalLikes = await BlogLike.countDocuments({ blogPost: blogPostId });
    const totalComments = await BlogComment.countDocuments({ 
      blogPost: blogPostId,
      status: 'approved'
    });

    res.json({
      success: true,
      stats: {
        ...ratingStats,
        totalLikes,
        totalComments
      }
    });
  } catch (error) {
    console.error('Error getting blog post stats:', error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
};