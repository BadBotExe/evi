const geometry = {
    rect([x, y, width, height, radius]) {
        const path = new Path2D();
        path.roundRect(x, y, width, height, radius);
        return path;
    },
    circle([x, y, radius]) {
        const path = new Path2D();
        path.arc(x, y, radius, 0, Math.PI * 2);
        return path;
    },
    path([data]) {
        return new Path2D(data);
    }
};

export function renderGuidePlot(width, height, shapes, attributes = '') {
    const data = shapes.map(shape => shape.join('|')).join('\n')
        .replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
    return `<canvas width="${width}" height="${height}" data-guide-plot="${data}"${attributes}></canvas>`;
}

function paintPlot(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const style = canvas.ownerDocument.defaultView.getComputedStyle(canvas);
    const color = key => style.getPropertyValue(key).trim();
    for (const shape of canvas.dataset.guidePlot.split('\n')) {
        const [type, fill, stroke, weight, opacity, dash, ...coords] = shape.split('|');
        const path = geometry[type](type === 'path' ? coords : coords.map(Number));
        ctx.globalAlpha = Number(opacity || 1);
        if (fill) {
            ctx.fillStyle = color(fill);
            ctx.fill(path);
        }
        if (stroke) {
            ctx.strokeStyle = color(stroke);
            ctx.lineWidth = Number(weight || 1);
            ctx.setLineDash(dash ? dash.split(' ').map(Number) : []);
            ctx.stroke(path);
        }
    }
}

const painted = new WeakSet();

export function paintGuidePlots(root) {
    for (const canvas of root.querySelectorAll('canvas[data-guide-plot]')) {
        if (painted.has(canvas)) continue;
        paintPlot(canvas);
        painted.add(canvas);
    }
}
