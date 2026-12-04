import React, { Component } from 'react';
import SlidePlayer from '../components/slidePlayer';
import updateRun from '~/modules/run/helpers/updateRun';
import navigateTo from '~/modules/run/helpers/navigateTo';
import getCurrentStage from '~/modules/run/helpers/getCurrentStage';
import ensureCurrentStage from '~/modules/run/helpers/ensureCurrentStage';
import WithCache from '~/core/cache/containers/withCache';
import navigateBack from '~/modules/run/helpers/navigateBack';
import navigateToNextSlide from '~/modules/run/helpers/navigateToNextSlide';
import getSlideNavigationDetails from '~/modules/run/helpers/getSlideNavigationDetails';
import setSlideToComplete from '~/modules/run/helpers/setSlideToComplete';
import setScenarioConsent from '~/modules/run/helpers/setScenarioConsent';
import getNextSlide from '~/modules/run/helpers/getNextSlide';
import setScenarioToComplete from '~/modules/run/helpers/setScenarioToComplete';
import WithRouter from '~/core/app/components/withRouter';
import addModal from '~/core/dialogs/helpers/addModal';
import getCache from '~/core/cache/helpers/getCache';
import setShouldStopNavigation from '~/modules/run/helpers/setShouldStopNavigation';
import setSlideToSubmitted from '~/modules/run/helpers/setSlideToSubmitted';
import setScenarioToArchived from '~/modules/run/helpers/setScenarioToArchived';
import isScenarioInPlay from '~/modules/scenarios/helpers/isScenarioInPlay';
import getCohortFromSearchParams from '~/modules/cohorts/helpers/getCohortFromSearchParams';
import getActiveSlideStems from '../helpers/getActiveSlideStems';
import getIsRecordingAudio from '~/modules/run/helpers/getIsRecordingAudio';
import { Scenario } from '~/modules/scenarios/scenarios.types';
import { ActiveSlide, Slide, SlideAction } from '../slides.types';
import triggerSlideFeedback from '../helpers/triggerSlideFeedback';
import getStemNavigationDetails from '~/modules/run/helpers/getStemNavigationDetails';
import getStemByRef from '~/modules/stems/helpers/getStemByRef';
import triggerStemBranching from '~/modules/stems/helpers/triggerStemBranching';

interface SlidePlayerContainerProps {
  scenario: Scenario,
  activeSlide?: ActiveSlide | null,
  activeBlocks: any[],
  isPreview?: boolean,
  run: { data: any },
  router: any
}

interface SlidePlayerContainerState {
  isLoading: boolean,
  isMenuOpen: boolean,
  isSubmitting: boolean,
  shouldStopNavigation: boolean
}

class SlidePlayerContainer extends Component<SlidePlayerContainerProps, SlidePlayerContainerState> {

  state = {
    isLoading: true,
    isMenuOpen: false,
    isSubmitting: false,
    shouldStopNavigation: false
  }

  componentDidMount = () => {
    ensureCurrentStage();
    this.setState({ isLoading: false });
  }

  componentDidUpdate = (prevProps: SlidePlayerContainerProps) => {
    if (this.props.activeSlide !== prevProps.activeSlide) {
      ensureCurrentStage();
      this.setState({ isLoading: false });
    }
  }

  getNavigationDetails = () => {

    let primaryAction: SlideAction | undefined;
    let secondaryAction: SlideAction | undefined;

    const { activeSlide } = this.props;

    const { isSubmitting } = this.state;

    const { isAbleToCompleteSlide, hasRequiredPrompts, hasPrompts, isSubmitted } = getSlideNavigationDetails();

    const { hasChildStems } = getStemNavigationDetails();

    const isRecordingAudio = getIsRecordingAudio();

    if (activeSlide?.slideType === 'CONSENT') {
      secondaryAction = {
        action: 'CONSENT_DENIED',
        color: 'warning',
        text: 'No, I do not consent',
        isActive: true
      }
      primaryAction = {
        action: 'CONSENT_ACCEPTED',
        color: 'primary',
        text: 'Yes, I consent',
        isActive: true
      }
    } else {
      const nextSlide = getNextSlide();

      if (nextSlide || (!nextSlide && this.props.isPreview)) {
        primaryAction = {
          action: 'NEXT',
          color: 'primary',
          text: 'Next',
          isActive: hasRequiredPrompts && !isAbleToCompleteSlide,
          isDisabled: isRecordingAudio
        }
        secondaryAction = {
          action: 'BACK',
          text: 'Back',
          isActive: true,
          isDisabled: isSubmitting
        }
        if (hasPrompts && !isSubmitted) {
          primaryAction = {
            action: 'SUBMIT',
            color: 'primary',
            text: isSubmitting ? 'Submitting' : 'Submit',
            isDisabled: (hasRequiredPrompts && !isAbleToCompleteSlide) || isSubmitting || isRecordingAudio
          }
        }
      } else {
        if (this.props.run.data.isComplete) {
          const cohort = getCohortFromSearchParams(this.props.router);
          secondaryAction = {
            action: 'RERUN_SCENARIO',
            text: 'Rerun this scenario'
          }
          primaryAction = {
            action: 'RETURN_TO_SCENARIOS',
            color: 'primary',
            text: cohort ? 'Return to cohort' : 'Return to scenarios'
          }
        } else if (hasPrompts && !isSubmitted) {
          secondaryAction = {
            action: 'BACK',
            text: 'Back',
            isActive: true,
            isDisabled: isSubmitting
          }
          primaryAction = {
            action: 'SUBMIT',
            color: 'primary',
            text: isSubmitting ? 'Submitting' : 'Submit',
            isDisabled: (hasRequiredPrompts && !isAbleToCompleteSlide) || isSubmitting
          }
        } else if (hasChildStems && !isSubmitted) {
          secondaryAction = {
            action: 'BACK',
            text: 'Back',
            isActive: true,
            isDisabled: isSubmitting
          }
          primaryAction = {
            action: 'SUBMIT',
            color: 'primary',
            text: isSubmitting ? 'Submitting' : 'Submit',
            isDisabled: (hasRequiredPrompts && !isAbleToCompleteSlide) || isSubmitting
          }
        } else if (hasChildStems && isSubmitted && activeSlide?.hasFeedback) {
          secondaryAction = {
            action: 'BACK',
            text: 'Back',
            isActive: true,
            isDisabled: isSubmitting
          }
          primaryAction = {
            action: 'NEXT',
            color: 'primary',
            text: 'Next',
            isDisabled: isSubmitting
          }
        } else if (hasChildStems && isSubmitted && !activeSlide?.hasFeedback && isAbleToCompleteSlide) {
          secondaryAction = {
            action: 'BACK',
            text: 'Back',
            isActive: true,
            isDisabled: isSubmitting
          }
          primaryAction = {
            action: 'NEXT',
            color: 'primary',
            text: 'Next',
            isDisabled: isSubmitting
          }
        } else {
          secondaryAction = {
            action: 'BACK',
            text: 'Back',
            isActive: true
          }
          primaryAction = {
            action: 'COMPLETE_SCENARIO',
            color: 'primary',
            text: 'Finish',
          }
        }
      }
    }

    return {
      hasPrompts,
      primaryAction,
      secondaryAction
    }

  }

  onUpdateBlockTracking = async ({ blockRef, update }: { blockRef: string, update: any }) => {
    await updateRun({ slideRef: this.props.activeSlide!.ref, blockRef, update });
  }

  onPreviousSlideClicked = () => {
    return navigateBack({ router: this.props.router });
  }

  onNextSlideClicked = async () => {
    const { activeSlide } = this.props;
    setSlideToComplete({ slideRef: activeSlide!.ref });
    const stage = ensureCurrentStage();
    if (stage.navigateToSlide) {
      return navigateTo({ slideRef: stage.navigateToSlide, router: this.props.router });
    }

    const { hasChildStems, isLastSlideInStem } = getStemNavigationDetails();
    if (activeSlide?.hasFeedback && hasChildStems && isLastSlideInStem) {
      this.setState({ isSubmitting: true });
      const stem = getStemByRef({ ref: activeSlide.stemRef });
      await triggerStemBranching({ stem, slide: activeSlide as Slide, router: this.props.router });
      this.setState({ isSubmitting: false });
      return;
    }

    return navigateToNextSlide({ router: this.props.router });
  }

  onSubmitSlideClicked = async () => {
    this.setState({ isSubmitting: true });
    setSlideToComplete({ slideRef: this.props.activeSlide!.ref });
    if (this.props.activeSlide && this.props.activeSlide.hasFeedback) {
      setShouldStopNavigation(true);
      await triggerSlideFeedback({ slide: this.props.activeSlide });
    }

    const { hasChildStems, isLastSlideInStem } = getStemNavigationDetails();
    if (this.props.activeSlide && !this.props.activeSlide.hasFeedback && hasChildStems && isLastSlideInStem) {
      setShouldStopNavigation(true);
      const stem = getStemByRef({ ref: this.props.activeSlide.stemRef });
      await triggerStemBranching({ stem, slide: this.props.activeSlide as Slide, router: this.props.router });
    }

    setSlideToSubmitted();
    const stage = ensureCurrentStage();
    this.setState({ isSubmitting: false });

    if (!stage.shouldStopNavigation) {
      return navigateToNextSlide({ router: this.props.router });
    }
  }

  onConsentAcceptedClicked = () => {
    setSlideToComplete({ slideRef: 'CONSENT' });
    setScenarioConsent(true);
    return navigateToNextSlide({ router: this.props.router });
  }

  onConsentDeniedClicked = () => {
    setSlideToComplete({ slideRef: 'CONSENT' });
    setScenarioConsent(false);
    return navigateToNextSlide({ router: this.props.router });
  }

  onFinishScenarioClicked = () => {
    setScenarioToArchived();
  }

  onCompleteScenarioClicked = () => {
    setSlideToComplete({ slideRef: this.props.activeSlide!.ref });
    setScenarioToComplete();
  }

  navigateTo = ({ slideRef }: { slideRef: string }) => {
    return navigateTo({ slideRef, router: this.props.router });
  }

  onActionClicked = (action: string) => {
    switch (action) {
      case 'CONSENT_DENIED':
        this.onConsentDeniedClicked();
        break;
      case 'CONSENT_ACCEPTED':
        this.onConsentAcceptedClicked();
        break;
      case 'BACK':
        this.onPreviousSlideClicked();
        break;
      case 'NEXT':
        this.onNextSlideClicked();
        break;
      case 'FINISH_SCENARIO':
        this.onFinishScenarioClicked();
        break;
      case 'COMPLETE_SCENARIO':
        this.onCompleteScenarioClicked();
        break;
      case 'SUBMIT':
        this.onSubmitSlideClicked();
        break;
      case 'RETURN_TO_SCENARIOS': {
        const cohort = getCohortFromSearchParams(this.props.router);
        if (cohort) {
          this.props.router.navigate(`/cohorts/${cohort}/overview`);
        } else {
          this.props.router.navigate(`/scenarios`);
        }
        break;
      }
      case 'RERUN_SCENARIO':
        if (!isScenarioInPlay()) {
          const run = getCache('run');
          run.set({}, { setType: 'replace' });
          navigateTo({ slideRef: 'CONSENT', router: this.props.router });
          getCache('editor').set({ stemPath: [] });
        } else {
          setScenarioToArchived().then(() => {
            window.location.href = window.location.pathname;
          });
        }
        break;
    }
  }

  onMenuClicked = (isMenuOpen: boolean) => {
    this.setState({ isMenuOpen });
  }

  onMenuActionClicked = (action: string) => {
    if (action === 'END_SCENARIO_RUN') {
      addModal({
        title: 'End this run?',
        body: "You can't come back to this run, but you can start a new one later.",
        actions: [{
          type: 'NO',
          text: 'No'
        }, {
          type: 'YES',
          text: 'Yes',
          color: 'primary'
        }]
      }, (state: string, { type, modal }: { type: string, modal: any }) => {
        if (state === 'ACTION') {
          if (type === 'YES') {
            this.onActionClicked('FINISH_SCENARIO');
            setTimeout(() => {
              const cohort = getCohortFromSearchParams(this.props.router);
              this.props.router.navigate(cohort ? `/cohorts/${cohort}/overview` : `/scenarios`);
            }, 1000);
          }
        }
      })
    }
  }

  render() {

    const { scenario, activeSlide, activeBlocks } = this.props;

    const { isMenuOpen } = this.state;

    const slideStage = getCurrentStage();

    const {
      hasPrompts,
      primaryAction,
      secondaryAction,
    } = this.getNavigationDetails();

    console.log(primaryAction);

    const activeSlideStems = getActiveSlideStems({ activeSlideRef: activeSlide?.ref });

    return (
      <SlidePlayer
        scenario={scenario}
        activeSlide={activeSlide}
        activeBlocks={activeBlocks}
        activeSlideStems={activeSlideStems}
        run={this.props.run.data}
        isLoading={this.state.isLoading}
        isMenuOpen={isMenuOpen}
        hasPrompts={hasPrompts}
        navigateTo={this.navigateTo}
        slideStage={slideStage}
        primaryAction={primaryAction}
        secondaryAction={secondaryAction}
        onActionClicked={this.onActionClicked}
        onUpdateBlockTracking={this.onUpdateBlockTracking}
        onMenuClicked={this.onMenuClicked}
        onMenuActionClicked={this.onMenuActionClicked}
      />
    );
  }
};

export default WithRouter(WithCache(SlidePlayerContainer, {}, ['run']));