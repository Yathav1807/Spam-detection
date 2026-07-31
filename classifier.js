/**
 * Core Naive Bayes Spam Classifier Engine
 */

class NaiveBayesClassifier {
  constructor(options = {}) {
    this.options = Object.assign({
      alpha: 1.0,           // Laplace smoothing parameter
      useStopWords: true,   // Filter out common english stop words
      minWordLength: 2      // Minimum word length to process
    }, options);

    // Stop words list
    this.stopWords = new Set([
      'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'arent',
      'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 
      'cant', 'cannot', 'could', 'couldnt', 'did', 'didnt', 'do', 'does', 'doesnt', 'doing', 'dont', 
      'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'hadnt', 'has', 'hasnt', 'have', 
      'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her', 'here', 'heres', 'hers', 'herself', 'him', 
      'himself', 'his', 'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in', 'into', 'is', 'isnt', 
      'it', 'its', 'itself', 'lets', 'me', 'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor', 'not', 
      'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 
      'own', 'same', 'shant', 'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so', 'some', 'such', 
      'than', 'that', 'thats', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'theres', 
      'these', 'they', 'theyd', 'theyll', 'theyre', 'theyve', 'this', 'those', 'through', 'to', 'too', 
      'under', 'until', 'up', 'very', 'was', 'wasnt', 'we', 'wed', 'well', 'were', 'weve', 'werent', 
      'what', 'whats', 'when', 'whens', 'where', 'wheres', 'which', 'while', 'who', 'whos', 'whom', 
      'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you', 'youd', 'youll', 'youre', 'youve', 
      'your', 'yours', 'yourself', 'yourselves'
    ]);

    this.reset();
    this.loadDefaultDataset();
  }

  /**
   * Reset the model's knowledge
   */
  reset() {
    this.documents = { spam: 0, ham: 0 };
    this.vocabulary = new Set();
    this.wordCounts = { spam: {}, ham: {} };
    this.totalWordCounts = { spam: 0, ham: 0 };
    this.rawDataset = []; // Keep a list of all training samples for UI table view
  }

  /**
   * Tokenize text into an array of words
   * @param {string} text 
   * @returns {string[]}
   */
  tokenize(text) {
    if (!text) return [];
    
    // Clean and split text
    const cleanText = text
      .toLowerCase()
      .replace(/[^\w\s']/g, ' ') // replace punctuation with space (keep apostrophes)
      .replace(/\s+/g, ' ')      // collapse whitespace
      .trim();

    const tokens = cleanText.split(' ');
    
    return tokens.filter(token => {
      if (token.length < this.options.minWordLength) return false;
      if (this.options.useStopWords && this.stopWords.has(token)) return false;
      return true;
    });
  }

  /**
   * Train the classifier with a document
   * @param {string} text 
   * @param {'spam'|'ham'} label 
   */
  train(text, label) {
    if (!text || (label !== 'spam' && label !== 'ham')) return;

    this.rawDataset.push({ text, label, id: Date.now() + Math.random().toString(36).substr(2, 9) });
    
    this.documents[label]++;
    const tokens = this.tokenize(text);

    tokens.forEach(token => {
      this.vocabulary.add(token);
      this.wordCounts[label][token] = (this.wordCounts[label][token] || 0) + 1;
      this.totalWordCounts[label]++;
    });
  }

  /**
   * Remove a document from training (used in UI edits)
   * @param {string} id 
   */
  removeTrainingSample(id) {
    const index = this.rawDataset.findIndex(item => item.id === id);
    if (index === -1) return false;
    
    // Simplest way is to remove from dataset and rebuild counts
    this.rawDataset.splice(index, 1);
    this.rebuildCounts();
    return true;
  }

  /**
   * Add a new training sample
   * @param {string} text 
   * @param {'spam'|'ham'} label 
   */
  addTrainingSample(text, label) {
    this.train(text, label);
  }

  /**
   * Rebuild the word count directories from rawDataset
   */
  rebuildCounts() {
    const datasetCopy = [...this.rawDataset];
    
    // Reset state
    this.documents = { spam: 0, ham: 0 };
    this.vocabulary = new Set();
    this.wordCounts = { spam: {}, ham: {} };
    this.totalWordCounts = { spam: 0, ham: 0 };
    this.rawDataset = [];

    // Re-train
    datasetCopy.forEach(item => {
      this.train(item.text, item.label);
    });
  }

  /**
   * Classify a message and return the probabilities
   * @param {string} text 
   * @returns {Object} classification result
   */
  classify(text) {
    const tokens = this.tokenize(text);
    
    // If no words after tokenization, fallback to prior probabilities
    const totalDocs = this.documents.spam + this.documents.ham;
    if (totalDocs === 0) {
      return { score: 0.5, label: 'ham', spamProbability: 0.5, hamProbability: 0.5, tokenAnalysis: [] };
    }

    const priorSpam = this.documents.spam / totalDocs;
    const priorHam = this.documents.ham / totalDocs;

    // Use logs to prevent underflow
    let logSpam = Math.log(priorSpam || 0.0001);
    let logHam = Math.log(priorHam || 0.0001);

    const vocabSize = this.vocabulary.size;
    const alpha = this.options.alpha;

    // For extracting detailed word contributions
    const tokenAnalysis = [];

    tokens.forEach(token => {
      const spamWordCount = this.wordCounts.spam[token] || 0;
      const hamWordCount = this.wordCounts.ham[token] || 0;

      // Laplace smoothed probability of word given class
      const pWordGivenSpam = (spamWordCount + alpha) / (this.totalWordCounts.spam + alpha * vocabSize);
      const pWordGivenHam = (hamWordCount + alpha) / (this.totalWordCounts.ham + alpha * vocabSize);

      logSpam += Math.log(pWordGivenSpam);
      logHam += Math.log(pWordGivenHam);

      // Relative probability contribution (Spam vs Ham)
      // P(Spam|Word) = P(Word|Spam)*P(Spam) / [P(Word|Spam)*P(Spam) + P(Word|Ham)*P(Ham)]
      const numerator = pWordGivenSpam * priorSpam;
      const denominator = numerator + (pWordGivenHam * priorHam);
      const wordSpamProbability = denominator > 0 ? numerator / denominator : 0.5;

      tokenAnalysis.push({
        token,
        spamCount: spamWordCount,
        hamCount: hamWordCount,
        spamProbability: wordSpamProbability
      });
    });

    // Normalizing log probabilities to output a range [0, 1]
    // P(Spam) = e^logSpam / (e^logSpam + e^logHam)
    // To avoid infinity/nan with exponentiating logs, we use the log-sum-exp trick:
    const maxLog = Math.max(logSpam, logHam);
    const spamExp = Math.exp(logSpam - maxLog);
    const hamExp = Math.exp(logHam - maxLog);
    const spamProbability = spamExp / (spamExp + hamExp);
    const hamProbability = hamExp / (spamExp + hamExp);

    return {
      score: spamProbability, // 0 is pure ham, 1 is pure spam
      label: spamProbability > 0.5 ? 'spam' : 'ham',
      spamProbability,
      hamProbability,
      tokenAnalysis,
      logSpam,
      logHam
    };
  }

  /**
   * Preload with default training dataset (Spam & Ham)
   */
  loadDefaultDataset() {
    const initialSpam = [
      "CONGRATULATIONS! You have won a free iPhone 15 Pro. Click here to claim your reward instantly. Call 1-800-FREE-GIFTS.",
      "Get rich quick! Earn up to $5000 a day working from home. No experience needed. Sign up now at richfast.com!",
      "Urgent: Your bank account has been suspended due to suspicious activity. Verify your login details immediately at security-bank.net.",
      "Double your crypto overnight. Send 0.1 BTC and receive 0.2 BTC back guaranteed! Special promotional offer ending in 1 hour.",
      "Meet hot singles in your area tonight! Join for free now. No obligation. 100% confidential.",
      "Enlarge your member naturally! Amazing medical breakthrough. Order now for 50% discount. Limited supplies available.",
      "Congratulations! Your email has won cash prize worth $1,000,000 in the British national lottery. Contact agent info@draws.co.uk",
      "Get cheap viagra, cialis, valium without prescription. Express shipping worldwide, discrete packaging. Click here.",
      "Dear customer, your DHL package delivery failed. Please click this link to update your delivery address and pay $1.50 custom fee.",
      "Urgent alert: IRS tax refund of $450 is waiting for you. Submit your credit card details to claim your refund before it expires.",
      "You have a pending voice message. Click here to listen to the audio record: voicemails-telecom.org/listen",
      "Special discount! 90% off on all luxury watches - Rolex, Omega, Cartier. Fast shipping, high quality replicas.",
      "Get pre-approved for a personal loan of up to $25,000 with low interest rates. No credit check required. Apply in minutes.",
      "Verify your PayPal account information. Failure to do so will result in permanent account limitation. login-paypal-security.com",
      "Dear winner, you were selected as the lucky user of the day. Get your $100 Amazon gift card coupon now. Just fill out this survey.",
      "Invest in this hot new penny stock before it skyrockets! 500% gains predicted by expert financial analysts. Buy now!",
      "Refinance your mortgage today and save thousands. Low rates, zero down payment. Get your free custom quote now.",
      "Lose 20 pounds in 2 weeks! Revolutionary diet pill melts fat while you sleep. Free trial bottle. Pay only shipping.",
      "Your Netflix subscription has expired. Please update your billing information immediately to avoid service interruption: renew-netflix.co"
    ];

    const initialHam = [
      "Hey, are we still meeting for lunch today at 1 PM? Let me know, we can go to that Italian place.",
      "Hi Team, please review the slides for the client presentation tomorrow morning. Send your feedback by 5 PM.",
      "Hi Mom, I will be arriving at the airport at 6 PM. Can you pick me up, or should I take a cab?",
      "Thanks for sending the document. I looked over it and everything looks good. I will submit it to the system.",
      "Hey buddy, happy birthday! Hope you have an awesome day and we should catch up sometime next week.",
      "Dear student, this is a reminder that the registration deadline for the fall semester is August 15th.",
      "Just wanted to follow up on our phone call yesterday. Have you had a chance to speak to the manager about the budget?",
      "Hi, can you send me the receipt for yesterday's dinner? I need it to submit my expense report.",
      "Hey! Are you watching the game tonight? Let's go to the pub around 7:30 to grab some table.",
      "Hi doctor, I would like to reschedule my appointment from Tuesday to Thursday if you have any opening.",
      "Hi everyone, the weekly status meeting has been moved to 3 PM today because of a scheduling conflict.",
      "Yes, I can confirm that the package was received this morning at the front desk. Thank you for the quick shipping.",
      "Hey, did you leave your notebook in the conference room? I found one here and it looks like yours.",
      "Hi, your reservation at the Grand Bistro has been confirmed for 4 people on Friday at 8:00 PM. Enjoy your meal!",
      "Dear candidate, thank you for interviewing with us. We are currently reviewing all applications and will update you next week.",
      "Could you please review the attached draft of the contract and add your comments directly in the word file?",
      "Hey, I'm running about 10 minutes late to the meeting. Please start without me, I'll join as soon as I can.",
      "Hello, I hope you are having a productive week. Let's schedule a 15-minute quick sync on Thursday morning.",
      "Here is the shopping list: milk, eggs, bread, coffee beans, and some fresh chicken breast for dinner.",
      "Hi, thank you for your inquiry about our software. I have attached our pricing brochure and API documentation."
    ];

    // Train the initial set
    initialSpam.forEach(text => this.train(text, 'spam'));
    initialHam.forEach(text => this.train(text, 'ham'));
  }
}

// Export for browser environment
if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
  module.exports = NaiveBayesClassifier;
} else {
  window.NaiveBayesClassifier = NaiveBayesClassifier;
}
