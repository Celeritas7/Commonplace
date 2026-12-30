/* home-data.js — what the home page (index.html, book/js/home.js) lists besides the 18 chapters.
   Add a note: one line in AI_NOTES (and its link in notes/index.html).
   Each note: [mark name, path under notes/, title, one line about it].
   The mark name is the one the note saves "Mark reviewed" under ("reviewed-<name>"): its data-note, NOTE_ID or NID. */
window.AI_NOTES = [
  { id: "maths", name: "Maths", sub: "Read these before neural networks", items: [
    ["math-vectors", "math/vectors.html", "Vectors and matrices", "dot product, shapes, what a matrix does, PCA"],
    ["math-slopes", "math/slopes.html", "Slopes and gradients", "derivatives, the chain rule, backpropagation by hand"],
    ["math-probability", "math/probability.html", "Probability for machine learning", "normal curve, Bayes, log loss, softmax"]
  ]},
  { id: "ml", name: "Machine learning", sub: "Géron chapters 1 to 9", items: [
    ["geron-ch01", "classical-ml/geron-ch01-ml-landscape.html", "1 · The machine learning landscape", "types of ML systems, main challenges, validation"],
    ["geron-ch02", "classical-ml/geron-ch02-end-to-end-project.html", "2 · End-to-end project", "split, explore, prepare, pipelines, tune"],
    ["geron-ch03", "classical-ml/geron-ch03-classification.html", "3 · Classification", "precision and recall, thresholds, ROC"],
    ["geron-ch04", "classical-ml/geron-ch04-training-models.html", "4 · Training models", "normal equation, gradient descent, Ridge, logistic"],
    ["gradient-descent.html", "classical-ml/gradient-descent.html", "Gradient descent demo", "step the descent, change the learning rate"],
    ["geron-ch05", "classical-ml/geron-ch05-svm.html", "5 · Support vector machines", "margins, C, kernels, SVR"],
    ["geron-ch06", "classical-ml/geron-ch06-decision-trees.html", "6 · Decision trees", "CART, gini and entropy, regularisation"],
    ["geron-ch07", "classical-ml/geron-ch07-ensembles.html", "7 · Ensembles and random forests", "voting, bagging, boosting, stacking"],
    ["geron-ch08", "classical-ml/geron-ch08-dimensionality-reduction.html", "8 · Dimensionality reduction", "too many dimensions, PCA, kernel PCA, LLE"],
    ["geron-ch09", "classical-ml/geron-ch09-unsupervised.html", "9 · Unsupervised learning", "K-Means, DBSCAN, Gaussian mixtures"]
  ]},
  { id: "nn", name: "Neural networks", sub: "Géron chapters 10 to 13", items: [
    ["geron-ch10", "deep-learning/geron-ch10-neural-networks.html", "10 · Neural networks with Keras", "neurons, activations, backpropagation, settings"],
    ["geron-ch11", "deep-learning/geron-ch11-training-deep-networks.html", "11 · Training deep networks", "vanishing gradients, batch norm, optimizers, dropout"],
    ["geron-ch12", "deep-learning/geron-ch12-custom-tensorflow.html", "12 · Custom models with TensorFlow", "your own losses, layers and training loops"],
    ["geron-ch13", "deep-learning/geron-ch13-data-pipelines.html", "13 · Loading and preparing data", "tf.data, shuffling, prefetch, embeddings"]
  ]},
  { id: "maps", name: "Revision maps", sub: "A whole chapter on one flowchart", items: [
    ["ch1-ml-landscape", "foundations/ch1-ml-landscape.html", "Map of chapter 1", "the machine learning landscape"],
    ["ch2-end-to-end-project", "projects/ch2-end-to-end-project.html", "Map of chapter 2", "the eight steps of a project"]
  ]}
];

/* The interactive panels inside the notes: [path under notes/ with the panel's id, what you do, the topic]. */
window.AI_DEMOS = [
  ["Machine learning", [
    ["classical-ml/geron-ch01-ml-landscape.html#mbPanel", "A line against k nearest neighbours", "chapter 1"],
    ["classical-ml/geron-ch01-ml-landscape.html#ofPanel", "Underfit and overfit a curve", "chapter 1"],
    ["classical-ml/geron-ch02-end-to-end-project.html#play1", "Random or stratified test set", "chapter 2"],
    ["classical-ml/geron-ch02-end-to-end-project.html#play2", "One bad value against three scalers", "chapter 2"],
    ["classical-ml/geron-ch03-classification.html#thPanel", "Move the decision threshold", "chapter 3"],
    ["classical-ml/geron-ch03-classification.html#imPanel", "When accuracy flatters a rare class", "chapter 3"],
    ["classical-ml/gradient-descent.html#play1", "Step down the loss by hand", "gradient descent"],
    ["classical-ml/geron-ch04-training-models.html#gdPanel", "Three kinds of gradient descent", "chapter 4"],
    ["classical-ml/geron-ch04-training-models.html#play2", "Tame a wild polynomial with Ridge", "chapter 4"],
    ["classical-ml/geron-ch04-training-models.html#play3", "One feature, one sigmoid", "chapter 4"],
    ["classical-ml/geron-ch05-svm.html#play1", "Train a soft-margin SVM", "chapter 5"],
    ["classical-ml/geron-ch05-svm.html#play2", "γ, C and the kernel", "chapter 5"],
    ["classical-ml/geron-ch06-decision-trees.html#dtPanel", "Grow a decision tree", "chapter 6"],
    ["classical-ml/geron-ch06-decision-trees.html#play2", "Fit a noisy curve with a tree", "chapter 6"],
    ["classical-ml/geron-ch07-ensembles.html#vtPanel", "How much a crowd of voters gains", "chapter 7"],
    ["classical-ml/geron-ch07-ensembles.html#gbPanel", "Gradient boosting, step by step", "chapter 7"],
    ["classical-ml/geron-ch08-dimensionality-reduction.html#play1", "Random points in many dimensions", "chapter 8"],
    ["classical-ml/geron-ch08-dimensionality-reduction.html#play2", "Turn the projection axis", "chapter 8"],
    ["classical-ml/geron-ch09-unsupervised.html#kmPanel", "Step through K-Means", "chapter 9"],
    ["classical-ml/geron-ch09-unsupervised.html#dbPanel", "DBSCAN on two moons", "chapter 9"]
  ]],
  ["Maths", [
    ["math/vectors.html#play1", "Two arrows and their dot product", "vectors"],
    ["math/vectors.html#play2", "Move the plane with a matrix", "vectors"],
    ["math/slopes.html#play1", "From a rough slope to the exact one", "slopes"],
    ["math/slopes.html#play2", "Push a number through, and the slope back", "slopes"],
    ["math/probability.html#play1", "Area under the normal curve", "probability"],
    ["math/probability.html#play2", "1,000 people take a test", "probability"]
  ]],
  ["Neural networks", [
    ["deep-learning/geron-ch10-neural-networks.html#play1", "Train a network in the page", "chapter 10"],
    ["deep-learning/geron-ch11-training-deep-networks.html#play1", "Race the optimizers", "chapter 11"],
    ["deep-learning/geron-ch12-custom-tensorflow.html#play1", "One bad point against three losses", "chapter 12"],
    ["deep-learning/geron-ch13-data-pipelines.html#play1", "How big must the buffer be?", "chapter 13"],
    ["deep-learning/geron-ch13-data-pipelines.html#play2", "Who is waiting for whom?", "chapter 13"]
  ]]
];
