/* What the quiz knows about the names used in the code of the chapters and notes.
   One line per name:  kind  name  meaning
     f = something you call or create:  train_test_split(…), x.reshape(…)
     p = a setting you pass:            max_depth=3
     n = a setting, asked only where its value is not text
   The quiz (js/quiz.js) asks only about names that are in the code of the open page. A meaning must fit one name only,
   and must not contain the name. */
window.AI_QUIZ_NAMES = `
f array makes NumPy's own table of numbers from a Python list
f arange makes evenly spaced numbers from a start, a stop and a step
f linspace makes a chosen number of evenly spaced values between two ends
f logspace makes values spaced evenly on a log scale
f zeros makes an array filled with 0
f ones makes an array filled with 1
f eye makes an identity matrix
f reshape gives the same values a new shape
f ravel flattens an array to one dimension
f meshgrid turns two axes of values into a grid of points
f hstack joins arrays side by side
f vstack stacks arrays on top of each other
f hsplit cuts an array into parts, column-wise
f vsplit cuts an array into parts, row-wise
f dot multiplies two matrices or vectors
f argmax gives the position of the largest value
f argmin gives the position of the smallest value
f percentile gives the value below which a given share of the data lies
f default_rng creates a random number generator, usually with a seed
f permutation returns the values or positions in random order
f allclose checks that two arrays are equal apart from tiny rounding differences
f bincount counts how often each whole number occurs in an array
f clip limits values to a lowest and a highest allowed value
f astype converts a column or an array to another data type
f DataFrame creates a pandas table from a dict, a list or an array
f read_csv loads a comma-separated file into a table
f read_json loads a JSON file into a table
f read_excel loads a spreadsheet file into a table
f read_sql_query loads the result of a database query into a table
f head shows the first rows of a table
f tail shows the last rows of a table
f info lists the columns with their types and how many values are not missing
f describe gives count, mean, spread and quartiles for the number columns
f value_counts counts how often each value occurs in a column
f select_dtypes keeps only the columns of the chosen data types
f dropna removes rows that have missing values
f fillna replaces missing values with something you choose
f isnull marks which values are missing
f groupby splits the rows into groups, to summarise each one
f merge joins two tables on a shared column, like a SQL join
f concat glues tables together, below or beside each other
f pivot_table builds a summary table with one field as rows and another as columns
f get_dummies makes a 0/1 column for every category, in pandas
f rolling computes over a moving window of rows
f duplicated marks rows that repeat an earlier row
f train_test_split divides the data into a part to learn from and a part to check on
f cross_val_score trains and scores a model on several folds and returns one score per fold
f GridSearchCV tries every combination of the listed settings with cross-validation
f RandomizedSearchCV tries a fixed number of random combinations of settings with cross-validation
f make_pipeline chains preparation steps and a model into one object, naming the steps for you
f fit learns from the training data
f predict gives the model's answers for new rows
f predict_proba gives a probability for each class
f decision_function gives a signed score: how far a row is from the decision boundary
f partial_fit updates the model with one more batch, without starting again
f fit_transform learns the preparation from the data and applies it in one call
f fit_predict finds the clusters and returns each row's label in one call
f staged_predict gives the boosted model's answers after each added tree
f StandardScaler rescales each feature to mean 0 and standard deviation 1
f MinMaxScaler rescales each feature to a fixed range, normally 0 to 1
f RobustScaler rescales with the median and quartiles, so outliers matter less
f Normalizer rescales each row, not each column, to length 1
f Binarizer turns numbers into 0 or 1 with a threshold
f SimpleImputer fills missing values with the mean, median or most frequent value
f OneHotEncoder makes a 0/1 column for every category, as a scikit-learn step
f LabelEncoder turns category names into whole numbers, one per category
f PolynomialFeatures adds powers and products of the features, so a linear model can fit curves
f FunctionTransformer wraps your own function so it can be a pipeline step
f CountVectorizer learns a vocabulary and counts each word in a text
f TfidfVectorizer weights words by how often they are in a text and how rare they are overall
f HashingVectorizer turns text into numbers without keeping a vocabulary in memory
f VarianceThreshold drops features whose values hardly change
f SelectKBest keeps the given number of features with the best scores
f RFE removes the weakest features step by step, using a model's weights
f LinearRegression fits a straight line or plane by least squares, with no penalty
f Ridge linear regression with a squared penalty that shrinks all weights
f Lasso linear regression with an absolute-value penalty that sets some weights to exactly 0
f ElasticNet linear regression that mixes the squared and the absolute-value penalty
f RANSACRegressor fits a line on random subsets and ignores the outliers
f LogisticRegression a linear classifier that returns probabilities through a sigmoid or softmax
f SGDClassifier a linear classifier trained by stochastic gradient descent
f SGDRegressor a linear regression trained by stochastic gradient descent
f Perceptron the classic single-layer classifier that corrects its weights only on mistakes
f DecisionTreeClassifier predicts a class by asking a chain of yes/no questions
f DecisionTreeRegressor predicts a number by splitting the data into boxes and using each box's mean
f RandomForestClassifier lets many trees, each on a random sample of rows and features, vote on the class
f RandomForestRegressor averages the numbers predicted by many randomised trees
f BaggingClassifier trains the same kind of classifier on many random samples of the rows
f AdaBoostClassifier adds weak classifiers one after another, giving missed rows more weight
f GradientBoostingClassifier adds trees one by one, each fitted to the errors so far, to predict a class
f GradientBoostingRegressor adds trees one by one, each fitted to the errors so far, to predict a number
f VotingClassifier combines different classifiers by majority or average probability
f StackingClassifier trains a final model on the predictions of other classifiers
f KNeighborsClassifier gives a row the most common class among the closest training rows
f KNeighborsRegressor predicts the average value of the closest training rows
f NearestNeighbors only finds the closest rows; it predicts nothing
f NearestCentroid gives a row the class whose average point is closest
f GaussianNB naive Bayes for number features that follow a bell curve
f MultinomialNB naive Bayes for counts, such as words in a text
f BernoulliNB naive Bayes for yes/no features
f SVC support vector classifier that can use kernels for curved boundaries
f LinearSVC support vector classifier for straight boundaries only, fast on many rows
f SVR support vector machine that predicts a number
f KMeans groups rows around a chosen number of centres
f MiniBatchKMeans groups rows around centres using small random batches, for big data
f DBSCAN finds clusters as dense regions and marks lonely points as noise
f AgglomerativeClustering starts with every row alone and keeps joining the closest groups
f MeanShift moves points uphill to the densest spots; you do not choose the number of clusters
f GaussianMixture describes the data as several overlapping bell curves, with soft membership
f PCA projects the data onto the directions with the most variance
f IsolationForest finds anomalies as rows that random splits separate quickly
f LocalOutlierFactor finds anomalies as rows in a much sparser area than their neighbours
f OneClassSVM learns a boundary around normal data and flags what falls outside
f silhouette_score rates clusters from -1 to 1: close to their own group and far from the next
f mean_squared_error averages the squared differences between true and predicted numbers
f mean_absolute_error averages the plain sizes of the prediction errors
f r2_score tells how much of the target's variance is explained; 1 is perfect
f confusion_matrix counts every pair of true class and predicted class in a table
f classification_report prints precision, recall and F1 for every class
f precision_score of the rows predicted positive, the share that really is
f recall_score of the rows that really are positive, the share that was found
f f1_score the harmonic mean of precision and recall
f roc_auc_score the area under the curve of true against false positive rate
f precision_recall_curve gives precision and recall for every possible threshold
f load_iris a ready data set: 150 flowers of three kinds
f load_digits a ready data set: small 8 × 8 images of handwritten numbers
f load_breast_cancer a ready data set: tumour measurements, benign or malignant
f fetch_california_housing a ready data set: house prices per district
f make_blobs makes round groups of random points, to test clustering
f make_moons makes two interleaving half circles, which no straight line can separate
f make_circles makes a small ring inside a big ring
f make_regression makes a random problem where the target is a number
f make_classification makes a random problem where the target is a class
f scatter draws one dot per row
f imshow draws an array as an image
f pcolormesh colours a grid of values, often used for decision regions
f subplots creates a figure with one or more charts
f legend shows which colour or line is which
f xlabel names the horizontal axis
f ylabel names the vertical axis
f Sequential a Keras model that is a plain stack of layers
f Dense a layer in which every neuron is connected to every input
f Flatten turns an image into one long row of numbers
f Dropout switches off random neurons during training
f BatchNormalization re-centres and re-scales a layer's inputs for every batch
f EarlyStopping stops training when the validation score no longer improves
f ModelCheckpoint saves the model during training, for example only the best one
f Concatenate joins the outputs of two layers into one
f compile sets the loss, the optimizer and the metrics before training
f load_model reads a saved network from disk
f GradientTape records operations so that gradients can be computed from them
f add_weight creates a trainable variable inside your own layer
f prefetch prepares the next batch while the model works on the current one
f from_tensor_slices makes a data set with one element per row of an array
f MLPClassifier a small neural network for classes, inside scikit-learn
p test_size sets how much of the data is held back for checking
p random_state fixes the randomness, so you get the same result every time
p stratify keeps the class shares the same in both parts of a split
p shuffle decides whether the rows are put in random order
p cv sets the number of folds in cross-validation
p scoring chooses the measure used to compare models
p param_grid lists the settings and values a search should try
p n_iter sets how many random combinations a search tries
p n_jobs sets how many processor cores to use; -1 means all
p max_iter sets the largest number of passes an optimiser may make
p n_estimators sets the number of trees or models in an ensemble
p max_depth limits how many questions deep a tree may grow
p min_samples_leaf sets the fewest rows a leaf of a tree may hold
p max_features limits how many features are considered at each split
p max_leaf_nodes limits how many end boxes a tree may have
p criterion chooses how a tree measures the quality of a split, such as gini or entropy
p oob_score scores each tree on the rows it did not see
p bootstrap decides whether the samples are drawn with replacement
p voting chooses between counting votes (hard) and averaging probabilities (soft)
p n_neighbors sets how many of the closest rows are asked
p n_clusters sets how many groups to look for
p n_components sets how many dimensions, or mixture parts, to keep
p n_init sets how many times the algorithm restarts from other starting points
p eps the radius within which points count as neighbours in density clustering
p min_samples the number of neighbours that makes a point part of a dense region
p contamination the share of rows you expect to be anomalies
p kernel chooses the similarity function of a support vector machine, such as rbf
p degree sets the highest power used in polynomial features or a polynomial kernel
p class_weight makes mistakes on rare classes cost more
p penalty chooses the kind of regularisation, such as l1 or l2
p include_bias decides whether to add a column of ones
p stop_words removes very common words such as "the"
p chunksize reads a big file in pieces of this many rows
p strategy chooses what missing values are replaced with, such as the median
n learning_rate sets the size of each training step
p epochs sets how many times training goes through all the data
p batch_size sets how many rows are used for one weight update
p patience sets how many rounds without improvement to wait before stopping
p activation chooses the non-linear function of a layer, such as relu
p optimizer chooses the algorithm that updates the weights, such as Adam
p kernel_initializer chooses how a layer's weights are set at the start
`;
