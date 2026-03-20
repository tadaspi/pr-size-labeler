# PR Size Labeler & Review Time

Automatically labels your pull requests by size (XS, S, M, L, XL) and estimates review time. Helps teams prioritize code reviews and keep PRs small.

## Why?

- Large PRs get delayed or rubber-stamped
- Small PRs get reviewed faster and catch more bugs
- Teams that track PR size ship faster

## Usage

Add to `.github/workflows/pr-size.yml`:

```yaml
name: PR Size
on:
  pull_request:
    types: [opened, synchronize]

jobs:
  label:
    runs-on: ubuntu-latest
    permissions:
      pull-requests: write
      issues: write
    steps:
      - uses: tadaspi/pr-size-labeler@v1
```

That's it. Every PR gets:
- A color-coded size label (`size/XS` through `size/XL`)
- A comment with review time estimate

## Example Output

| Metric | Value |
|--------|-------|
| Files changed | 5 |
| Lines added | +42 |
| Lines removed | -18 |
| Total changes | 60 |
| Est. review time | ~18 minutes |

## Configuration

All inputs are optional:

```yaml
- uses: tadaspi/pr-size-labeler@v1
  with:
    xs-max: '10'      # Max lines for XS (default: 10)
    s-max: '50'       # Max lines for S (default: 50)
    m-max: '200'      # Max lines for M (default: 200)
    l-max: '500'      # Max lines for L (default: 500)
    add-comment: 'true'  # Add review time comment (default: true)
    label-prefix: 'size/'  # Label prefix (default: 'size/')
```

## Size Thresholds

| Label | Lines Changed | Color |
|-------|--------------|-------|
| size/XS | 0-10 | Green |
| size/S | 11-50 | Yellow-green |
| size/M | 51-200 | Orange |
| size/L | 201-500 | Dark orange |
| size/XL | 501+ | Red |

## Outputs

| Output | Description |
|--------|-------------|
| `size` | The size label (XS, S, M, L, XL) |
| `total-changes` | Total lines changed |
| `review-minutes` | Estimated review time in minutes |

Use outputs in subsequent steps:

```yaml
- uses: tadaspi/pr-size-labeler@v1
  id: size
- run: echo "This PR is ${{ steps.size.outputs.size }} and will take ~${{ steps.size.outputs.review-minutes }} minutes to review"
```

## License

MIT
