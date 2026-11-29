package com.msheker.alterf1.og;

import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.Path2D;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The AlterF1 logo for the share images, drawn from the same outlines as the frontend
 * {@code Logo.tsx} (PLAN.md §6, Dilim 8: "ALTERF1" in Chakra Petch italic over two roads that
 * part through a chicane). The paths only use the absolute M, L, H and Z commands.
 */
final class OgLogo {

    // Must be initialised before the paths below, which are parsed during class initialisation.
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z]|-?\\d*\\.?\\d+");

    /** Logo width and height in its own units (the frontend viewBox, without its 4-unit left pad). */
    static final double WIDTH = 278;
    static final double HEIGHT = 76;

    private static final Path2D ALTER = parse("M-2.26 45.24L19.72 4.64L26.91 4.64L34.63 45.24L26.62 45.24L25.00 36.25L10.73 36.25L5.74 45.24L-2.26 45.24ZM13.51 29.75L24.24 29.75L21.63 14.33L21.52 14.33L13.51 29.75ZM38.24 45.24L45.38 4.64L53.27 4.64L47.29 38.57L67.53 38.57L66.37 45.24L38.24 45.24ZM73.12 45.24L79.10 11.31L66.98 11.31L68.14 4.64L100.27 4.64L99.05 11.31L86.99 11.31L81.01 45.24L73.12 45.24ZM97.27 45.24L104.41 4.64L133.70 4.64L132.54 11.31L111.14 11.31L109.34 21.58L129.06 21.58L127.90 28.13L108.18 28.13L106.32 38.57L127.72 38.57L126.56 45.24L97.27 45.24ZM169.51 11.37L167.36 23.66L162.95 27.43L166.14 31.78L163.76 45.24L155.88 45.24L157.96 33.23L155.41 29.70L142.54 29.70L139.81 45.24L131.92 45.24L139.06 4.64L164.00 4.64L169.51 11.37ZM145.78 11.25L143.70 23.20L157.62 23.20L159.99 21.17L161.39 13.28L159.70 11.25L145.78 11.25Z");
    private static final Path2D F1 = parse("M170.57 45.24L177.71 4.64L206.42 4.64L205.26 11.31L184.43 11.31L182.46 22.56L200.50 22.56L199.34 29.23L181.30 29.23L178.46 45.24L170.57 45.24ZM209.86 45.24L215.54 13.05L205.97 17.57L207.25 10.32L218.56 4.64L224.88 4.64L217.75 45.24L209.86 45.24Z");
    private static final Path2D ROAD_REAL = parse("M0 54.52H247.86");
    private static final Path2D ROAD_ALT = parse("M0 54.52H78.35L86.47 68.44H247.86");
    private static final double ROAD_WIDTH = 5.8;
    private static final double ROAD_SHIFT = 13.59;
    private static final double SKEW = Math.tan(Math.toRadians(-14));

    private OgLogo() {}

    /** Draws the logo with its top-left corner at (x, y), {@code height} pixels tall. */
    static void draw(Graphics2D target, double x, double y, double height, Color text, Color accent) {
        // A child context, so the caller's stroke, colour and transform are left untouched.
        Graphics2D g = (Graphics2D) target.create();
        try {
            paint(g, x, y, height, text, accent);
        } finally {
            g.dispose();
        }
    }

    private static void paint(Graphics2D g, double x, double y, double height, Color text, Color accent) {
        double scale = height / HEIGHT;
        g.translate(x + 4 * scale, y);
        g.scale(scale, scale);

        g.setColor(text);
        g.fill(ALTER);
        g.setColor(accent);
        g.fill(F1);
        g.setStroke(new BasicStroke(2.2f, BasicStroke.CAP_BUTT, BasicStroke.JOIN_ROUND));
        g.draw(F1);

        g.translate(ROAD_SHIFT, 0);
        g.shear(SKEW, 0);
        g.setStroke(new BasicStroke((float) ROAD_WIDTH, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER));
        g.setColor(text);
        g.draw(ROAD_REAL);
        g.setColor(accent);
        g.draw(ROAD_ALT);
    }

    static Path2D parse(String d) {
        Path2D.Double path = new Path2D.Double();
        Matcher m = TOKEN.matcher(d);
        char command = 'M';
        double cx = 0;
        double cy = 0;
        double startX = 0;
        double startY = 0;
        while (m.find()) {
            String token = m.group();
            if (Character.isLetter(token.charAt(0))) {
                command = token.charAt(0);
                if ("MLHVZ".indexOf(command) < 0) {
                    throw new IllegalArgumentException("Unsupported path command " + command);
                }
                if (command == 'Z') {
                    path.closePath();
                    cx = startX;
                    cy = startY;
                }
                continue;
            }
            double value = Double.parseDouble(token);
            switch (command) {
                case 'M', 'L' -> {
                    if (!m.find() || Character.isLetter(m.group().charAt(0))) {
                        throw new IllegalArgumentException("Missing y coordinate after " + command);
                    }
                    cx = value;
                    cy = Double.parseDouble(m.group());
                    if (command == 'M') {
                        startX = cx;
                        startY = cy;
                        path.moveTo(cx, cy);
                        command = 'L';
                    } else {
                        path.lineTo(cx, cy);
                    }
                }
                case 'H' -> {
                    cx = value;
                    path.lineTo(cx, cy);
                }
                case 'V' -> {
                    cy = value;
                    path.lineTo(cx, cy);
                }
                default -> throw new IllegalArgumentException("Unsupported path command " + command);
            }
        }
        return path;
    }
}
