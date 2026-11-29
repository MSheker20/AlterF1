package com.msheker.alterf1.og;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.Path2D;
import java.awt.geom.Rectangle2D;
import java.awt.image.BufferedImage;
import org.junit.jupiter.api.Test;

class OgLogoTest {

    @Test
    void parsesAbsoluteMoveLineHorizontalAndClose() {
        Path2D path = OgLogo.parse("M0 10L5 0L10 10ZM20 4H30");

        Rectangle2D bounds = path.getBounds2D();
        assertThat(bounds.getMinX()).isEqualTo(0);
        assertThat(bounds.getMaxX()).isEqualTo(30);
        assertThat(bounds.getMinY()).isEqualTo(0);
        assertThat(bounds.getMaxY()).isEqualTo(10);
    }

    @Test
    void closeReturnsToTheSubpathStart() {
        Path2D path = OgLogo.parse("M10 10L20 10L20 20ZH0");

        assertThat(path.getBounds2D().getMinX()).isEqualTo(0);
        assertThat(path.getCurrentPoint().getY()).isEqualTo(10);
    }

    @Test
    void rejectsAMissingCoordinate() {
        assertThatThrownBy(() -> OgLogo.parse("M10")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void leavesTheCallersStrokeAndColourAlone() {
        BufferedImage image = new BufferedImage(10, 10, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        g.setColor(Color.BLUE);
        java.awt.Stroke stroke = g.getStroke();

        OgLogo.draw(g, 0, 0, 10, Color.WHITE, Color.RED);

        assertThat(g.getColor()).isEqualTo(Color.BLUE);
        assertThat(g.getStroke()).isSameAs(stroke);
        g.dispose();
    }

    @Test
    void rejectsCurves() {
        assertThatThrownBy(() -> OgLogo.parse("M0 0C1 1 2 2 3 3")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void drawsTheTextAndBothRoadsInsideItsBox() {
        BufferedImage image = new BufferedImage(300, 80, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        OgLogo.draw(g, 0, 0, OgLogo.HEIGHT, Color.WHITE, Color.RED);
        g.dispose();

        int white = 0;
        int red = 0;
        for (int x = 0; x < image.getWidth(); x++) {
            for (int y = 0; y < image.getHeight(); y++) {
                int rgb = image.getRGB(x, y) & 0xffffff;
                if (rgb == 0xffffff) {
                    white++;
                } else if (rgb == 0xff0000) {
                    red++;
                }
            }
        }
        assertThat(white).isGreaterThan(1500);
        assertThat(red).isGreaterThan(800);
    }
}
