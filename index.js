const core = require('@actions/core');
const github = require('@actions/github');

async function run() {
  try {
    const token = core.getInput('github-token');
    const octokit = github.getOctokit(token);
    const context = github.context;

    if (context.payload.pull_request == null) {
      core.info('Not a pull request event, skipping.');
      return;
    }

    const pr = context.payload.pull_request;
    const owner = context.repo.owner;
    const repo = context.repo.repo;
    const prNumber = pr.number;

    // Get PR diff stats
    const { data: prData } = await octokit.rest.pulls.get({
      owner,
      repo,
      pull_number: prNumber,
    });

    const additions = prData.additions || 0;
    const deletions = prData.deletions || 0;
    const totalChanges = additions + deletions;
    const filesChanged = prData.changed_files || 0;

    // Get size thresholds
    const xsMax = parseInt(core.getInput('xs-max'), 10);
    const sMax = parseInt(core.getInput('s-max'), 10);
    const mMax = parseInt(core.getInput('m-max'), 10);
    const lMax = parseInt(core.getInput('l-max'), 10);
    const prefix = core.getInput('label-prefix');
    const addComment = core.getInput('add-comment') === 'true';

    // Determine size
    let size;
    if (totalChanges <= xsMax) size = 'XS';
    else if (totalChanges <= sMax) size = 'S';
    else if (totalChanges <= mMax) size = 'M';
    else if (totalChanges <= lMax) size = 'L';
    else size = 'XL';

    const sizeLabel = `${prefix}${size}`;

    // Remove existing size labels
    const sizes = ['XS', 'S', 'M', 'L', 'XL'];
    const existingLabels = pr.labels.map(l => l.name);
    for (const s of sizes) {
      const label = `${prefix}${s}`;
      if (existingLabels.includes(label) && label !== sizeLabel) {
        try {
          await octokit.rest.issues.removeLabel({
            owner,
            repo,
            issue_number: prNumber,
            name: label,
          });
        } catch (e) {
          // Label might not exist, that's fine
        }
      }
    }

    // Ensure label exists and add it
    const labelColor = {
      XS: '3CBF00',
      S: '5D9801',
      M: 'FF9900',
      L: 'FF5500',
      XL: 'FF0000',
    };

    try {
      await octokit.rest.issues.createLabel({
        owner,
        repo,
        name: sizeLabel,
        color: labelColor[size],
        description: `PR size: ${size}`,
      });
    } catch (e) {
      // Label already exists, update color
      if (e.status === 422) {
        await octokit.rest.issues.updateLabel({
          owner,
          repo,
          name: sizeLabel,
          color: labelColor[size],
          description: `PR size: ${size}`,
        });
      }
    }

    await octokit.rest.issues.addLabels({
      owner,
      repo,
      issue_number: prNumber,
      labels: [sizeLabel],
    });

    core.info(`Added label: ${sizeLabel} (${totalChanges} lines changed)`);

    // Estimate review time
    // Based on research: ~200 lines/hour for careful review
    const reviewMinutes = Math.max(5, Math.ceil((totalChanges / 200) * 60));
    let reviewTime;
    if (reviewMinutes < 60) {
      reviewTime = `${reviewMinutes} minutes`;
    } else {
      const hours = Math.floor(reviewMinutes / 60);
      const mins = reviewMinutes % 60;
      reviewTime = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
    }

    // Add comment with review stats
    if (addComment) {
      const commentBody = [
        `## 📊 PR Size: **${size}**`,
        '',
        '| Metric | Value |',
        '|--------|-------|',
        `| Files changed | ${filesChanged} |`,
        `| Lines added | +${additions} |`,
        `| Lines removed | -${deletions} |`,
        `| Total changes | ${totalChanges} |`,
        `| Est. review time | ~${reviewTime} |`,
        '',
        `<sub>📏 Labeled by [PR Size Labeler](https://github.com/marketplace/actions/pr-size-labeler-review-time)</sub>`,
      ].join('\n');

      // Check for existing bot comment to update
      const { data: comments } = await octokit.rest.issues.listComments({
        owner,
        repo,
        issue_number: prNumber,
      });

      const botComment = comments.find(
        c => c.user.type === 'Bot' && c.body.includes('PR Size:')
      );

      if (botComment) {
        await octokit.rest.issues.updateComment({
          owner,
          repo,
          comment_id: botComment.id,
          body: commentBody,
        });
        core.info('Updated existing review comment');
      } else {
        await octokit.rest.issues.createComment({
          owner,
          repo,
          issue_number: prNumber,
          body: commentBody,
        });
        core.info('Added review time comment');
      }
    }

    // Set outputs
    core.setOutput('size', size);
    core.setOutput('total-changes', totalChanges.toString());
    core.setOutput('review-minutes', reviewMinutes.toString());

  } catch (error) {
    core.setFailed(`Action failed: ${error.message}`);
  }
}

run();
