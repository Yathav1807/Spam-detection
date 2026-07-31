# AuraSpam // Premium Naive Bayes Classifier Web Application

AuraSpam is a premium, high-fidelity client-side spam detection web application. It uses a Naive Bayes classification model built entirely in Vanilla JavaScript to run local real-time text analysis.

## Key Features
- **Real-Time Classification**: Text is analyzed instantly as you type, updating a responsive gauge chart displaying the spam probability.
- **Dynamic Word Highlighting**: Interactive word highlighting highlights spammy words in red and ham (legitimate) words in green. Hover over words to inspect their mathematical probabilities.
- **Dataset Manager**: View, filter, and delete from the 40+ built-in training records, or add your own custom samples. The model rebuilds instantly.
- **Bulk CSV Processor**: Upload a CSV file of messages, analyze them in batch, and export the predictions back as a CSV.
- **Developer Console**: Inspect step-by-step logs of how the probabilities were calculated, showing token counts, Laplace smoothing details, and the Log-Sum-Exp normalization.

## Math & Architecture
The classifier implements a standard Multinomial Naive Bayes model.

### 1. Laplace Smoothing
To avoid zero probabilities for words not present in the training set, we apply Laplace smoothing (additive smoothing with $\alpha = 1.0$):
$$P(w \mid \text{Class}) = \frac{\text{Count}(w, \text{Class}) + \alpha}{\text{TotalWords}(\text{Class}) + \alpha \cdot |V|}$$
Where:
- $\text{Count}(w, \text{Class})$ is the occurrence of word $w$ in the given class.
- $|V|$ is the size of the unique vocabulary.

### 2. Log-Likelihood Log Sums
Multiplying many small probabilities can cause floating-point underflow. AuraSpam sums the logarithms instead:
$$\ln P(\text{Class} \mid \text{Document}) \propto \ln P(\text{Class}) + \sum_{i=1}^{n} \ln P(w_i \mid \text{Class})$$

### 3. Log-Sum-Exp Trick for Normalization
To convert log-likelihoods back into clean probabilities in $[0, 1]$ without encountering arithmetic issues, we compute:
$$M = \max(\ln P(\text{Spam}), \ln P(\text{Ham}))$$
$$P(\text{Spam}) = \frac{e^{\ln P(\text{Spam}) - M}}{e^{\ln P(\text{Spam}) - M} + e^{\ln P(\text{Ham}) - M}}$$

## Quick Start
1. Clone or download the directory.
2. Double-click [index.html](file:///C:/Users/yatha/.gemini/antigravity/scratch/spam-detector/index.html) to open the application in any web browser.
3. (Optional) Run a local development server in the folder:
   - Python: `python -m http.server 8000`
   - Node: `npx serve`

## File Structure
- `index.html` - The modern, glassmorphic layout.
- `style.css` - Custom dark theme styling, layout styles, and animations.
- `classifier.js` - Naive Bayes model, data structures, and default training samples.
- `app.js` - Event handlers, drag-and-drop CSV handler, gauge renderer, pagination, and developer console log formatter.
- `.gitignore` - Standard files ignored from git.

## Git Version Control
This project is configured as a local Git repository. To push it to your GitHub/GitLab repository, run the following commands in your terminal:
```bash
# Add your remote origin repository
git remote add origin https://github.com/yourusername/spam-detector.git

# Rename main branch (if needed)
git branch -M main

# Push to your remote repository
git push -u origin main
```
