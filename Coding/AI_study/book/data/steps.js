/* Where a long chapter is cut into steps: the number of the cell each step starts at (empty cells are not counted), and a
   name where the cell has no heading or a poor one. Chapters that are not here follow the headings # and ## of the notebook.
   Read by js/reader.js and build_search.py (run that after a change). Each line must stay valid JSON after the "=". */
window.AI_STEPS = {
  "01b": [[1], [9], [13], [22], [29], [40], [48]],
  "02": [[1, "Introduction to Pandas"], [4], [11, "Loading CSV and JSON"], [17], [23], [30, "Choosing columns"], [43, "Choosing and filtering rows"], [53], [60], [75], [81], [98, "Append, merge, join and concatenate"], [110], [114]],
  "03": [[1, "Lines and points"], [7, "Several lines in one chart"], [12, "Scatter plots with colours"], [21, "Plotting a data file"]],
  "06": [[1, "Introduction to Decision Trees"], [7], [13], [26, "Splitting the sunny branch"], [43], [56], [68], [82], [97, "Advantages and limitations"]],
  "07": [[16], [41, "Training the sentiment model"], [54], [68]],
  "08": [[1, "Introduction to Composite Estimators"], [3], [23], [43], [58, "From non-normal to normal data"]],
  "09": [[1, "Cross Validation"], [22, "The cross validation API"], [32, "Stratified folds"], [43], [55, "Randomized search"], [71], [86, "Metrics for classification"], [98, "Metrics for regression"], [111, "Metrics for clustering"], [130, "Silhouette and Calinski-Harabasz"], [142, "Saving a model"], [169]],
  "10": [[1, "Introduction to Feature Selection"], [4], [13, "Chi-Square"], [21], [31, "Univariate regression test"], [39, "F score versus Mutual Information"], [44, "Mutual Information for regression"], [46, "Mutual Information for classification"], [57], [67], [72], [81]],
  "11": [[1, "Fundamentals of Nearest Neighbor"], [3], [16], [32, "Drawing the decision boundary"], [43, "Regression: the face pictures"], [53, "Regression: completing a face"], [60]],
  "12": [[1, "Introduction to Unsupervised Learning"], [3], [8], [15, "Types of Clustering"], [17, "KMeans"], [31], [41, "Hierarchical Clustering"], [49, "DBSCAN"], [57, "Measuring Performance of Clusters"], [76, "Silhouette and Calinski-Harabasz"]],
  "13": [[1, "Outliers"], [3, "Standard deviation method"], [12, "Interquartile range"], [23], [34], [42], [50], [57]],
  "14": [[1, "Introduction to Support Vector Machines"], [3, "Maximal and soft margin"], [5], [9, "Transforming the data by hand"], [15, "Linear kernel"], [30, "Polynomial and RBF kernels"], [42, "What C and gamma do"], [51], [58, "Your own kernel"]],
  "14b": [[1, "Motivations"], [8, "Maximizing the margin"], [11], [20, "Kernel SVM"], [30, "Softening margins"], [35, "Example: recognising faces"]],
  "15": [[1, "Imbalanced Classes & Impact"], [14], [33, "SMOTE"], [44, "ADASYN"], [54], [68, "Cluster centroids"], [78], [87]],
  "16": [[1, "Introduction to Ensemble Methods"], [3], [23, "Hyper-parameters and advantages"], [28], [36], [48]]
};
