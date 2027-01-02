/* eslint-disable */
import React from "react";
import { useNavigate } from "react-router-dom";
// nodejs library that concatenates classes
import classNames from "classnames";
// @material-ui/core components
import { makeStyles } from "@mui/styles";

// @material-ui/icons
import Paint from "@mui/icons-material/FormatPaint";
// core components

import GridContainer from "components/Grid/GridContainer.jsx";
import GridItem from "components/Grid/GridItem.jsx";
import Button from "components/CustomButtons/Button.jsx";

import Parallax from "components/Parallax/Parallax.jsx";

import styles from "assets/jss/material-kit-react/views/landingPage.js";

// Sections for this page
import IntroSection from "./Sections/IntroSection.jsx";
import WorkSection from "./Sections/WorkSection.jsx";
import Examples from "./Sections/Examples.jsx";
import Readme from "./Sections/Readme.jsx";

import homeBg from "assets/img/sign.jpg";

const useStyles = makeStyles(styles);

export default function HomePage(props) {
  const classes = useStyles();
  const navigate = useNavigate();

  const sectionScroll = (id) => {
    let top = document.getElementById(id).getBoundingClientRect().top;
    window.scroll({
      top: top,
      behavior: 'smooth'
    });
  }

  return (
    <div>
      <Parallax filter image={homeBg}>
        <div className={classes.container}>
          <GridContainer>
            <GridItem xs={12} sm={12} md={8}>
              <h1 className={classes.title}>Every App Starts<br />With a Foundation</h1>
              <h4>
                This app is designed as a launching point for future production
                applications. Using the latest and greatest of web development
                technologies including a full suite UI kit this platform
                provides a powerful spring board for rapid prototyping and
                development.
              </h4>
              <br />
              <Button
                color="info"
                onClick={() => sectionScroll('section-scroll')}
              >
                <Paint />
                Find out more
              </Button>
              {" "}
              <Button
                color="primary"
                onClick={() => navigate('/register')}
              >
                Create free account
              </Button>
            </GridItem>
          </GridContainer>
        </div>
      </Parallax>
      <div className={classNames(classes.main, classes.mainRaised)}>
        <div className={classes.container} id="section-scroll">
          <IntroSection />
          <WorkSection />
          <Examples />
          <Readme />
        </div>
      </div>

    </div>
  );
}
