// Tiny CPU z-buffer for attributing a detector sample to one visible source
// triangle. Larger proximity is nearer. Use 1/Z for perspective projection.
#include <math.h>
#include <stdint.h>

void trace(int vertices, const double *p, int count, const uint32_t *faces,
           int width, int height, double *nearest, int32_t *owner) {
    for (int i = 0; i < count; ++i) {
        const uint32_t *ids = faces + 3LL * i;
        if (ids[0] >= (uint32_t)vertices || ids[1] >= (uint32_t)vertices ||
            ids[2] >= (uint32_t)vertices) continue;
        const double *a = p + 3LL * ids[0];
        const double *b = p + 3LL * ids[1];
        const double *c = p + 3LL * ids[2];
        double bx = b[0] - a[0], by = b[1] - a[1];
        double cx = c[0] - a[0], cy = c[1] - a[1];
        double det = bx * cy - by * cx;
        if (fabs(det) < 1e-10) continue;
        int x0 = (int)ceil(fmax(0, fmin(a[0], fmin(b[0], c[0]))));
        int x1 = (int)floor(fmin(width - 1, fmax(a[0], fmax(b[0], c[0]))));
        int y0 = (int)ceil(fmax(0, fmin(a[1], fmin(b[1], c[1]))));
        int y1 = (int)floor(fmin(height - 1, fmax(a[1], fmax(b[1], c[1]))));
        for (int y = y0; y <= y1; ++y) {
            for (int x = x0; x <= x1; ++x) {
                double dx = x - a[0], dy = y - a[1];
                double u = (dx * cy - dy * cx) / det;
                double v = (bx * dy - by * dx) / det;
                if (u < -1e-9 || v < -1e-9 || u + v > 1.000000001) continue;
                double z = a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
                int k = y * width + x;
                if (z > nearest[k]) {
                    nearest[k] = z;
                    owner[k] = i;
                }
            }
        }
    }
}
